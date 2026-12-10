import { eq, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { recipeTags, tags } from "@/db/schema";
import { tagKey } from "@/lib/recipes/tag-names";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Transaction;

export function setRecipeTags(tx: Executor, recipeId: number, names: string[]) {
    tx.delete(recipeTags).where(eq(recipeTags.recipeId, recipeId)).run();

    for (const name of names) {
        const key = tagKey(name);
        const existing = tx.select({ id: tags.id }).from(tags).where(eq(tags.key, key)).get();
        const tagId = existing?.id ?? tx.insert(tags).values({ name, key }).returning({ id: tags.id }).get().id;
        tx.insert(recipeTags).values({ recipeId, tagId }).onConflictDoNothing().run();
    }
}

export function deleteUnusedTags(tx: Executor) {
    tx.delete(tags)
        .where(notInArray(tags.id, tx.select({ id: recipeTags.tagId }).from(recipeTags)))
        .run();
}

export async function listTagNames() {
    const rows = await db
        .select({ name: tags.name, usage: sql<number>`count(${recipeTags.recipeId})` })
        .from(tags)
        .leftJoin(recipeTags, eq(recipeTags.tagId, tags.id))
        .groupBy(tags.id);
    return rows.sort((a, b) => b.usage - a.usage || a.name.localeCompare(b.name, "cs")).map((row) => row.name);
}

export async function getTagsByRecipe() {
    const rows = await db
        .select({ recipeId: recipeTags.recipeId, name: tags.name })
        .from(recipeTags)
        .innerJoin(tags, eq(tags.id, recipeTags.tagId));
    const namesByRecipe = new Map<number, string[]>();
    for (const { recipeId, name } of rows) {
        const names = namesByRecipe.get(recipeId);
        if (names) names.push(name);
        else namesByRecipe.set(recipeId, [name]);
    }
    for (const names of namesByRecipe.values()) names.sort((a, b) => a.localeCompare(b, "cs"));
    return namesByRecipe;
}

export async function getRecipeTagNames(recipeId: number) {
    const rows = await db
        .select({ name: tags.name })
        .from(recipeTags)
        .innerJoin(tags, eq(tags.id, recipeTags.tagId))
        .where(eq(recipeTags.recipeId, recipeId));
    return rows.map((row) => row.name).sort((a, b) => a.localeCompare(b, "cs"));
}
