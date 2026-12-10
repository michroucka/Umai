import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { cooks, ingredients, recipes, recipeTags, steps, tags } from "@/db/schema";
import type { Backup, BackupRecipe } from "@/lib/backup/backup-format";

const pragueDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" });

function groupByRecipeId<Row extends { recipeId: number }, Item>(rows: Row[], toItem: (row: Row) => Item) {
    const groups = new Map<number, Item[]>();
    for (const row of rows) {
        const group = groups.get(row.recipeId) ?? [];
        group.push(toItem(row));
        groups.set(row.recipeId, group);
    }
    return groups;
}

export async function buildBackup(now = new Date()): Promise<Backup> {
    const [recipeRows, ingredientRows, stepRows, cookRows, tagRows] = await Promise.all([
        db.select().from(recipes).orderBy(asc(recipes.id)),
        db.select().from(ingredients).orderBy(asc(ingredients.id)),
        db.select().from(steps).orderBy(asc(steps.stepOrder)),
        db.select().from(cooks).orderBy(asc(cooks.cookedAt)),
        db
            .select({ recipeId: recipeTags.recipeId, name: tags.name })
            .from(recipeTags)
            .innerJoin(tags, eq(recipeTags.tagId, tags.id))
            .orderBy(asc(tags.name)),
    ]);

    const ingredientsByRecipe = groupByRecipeId(ingredientRows, ({ name, note, amount, amountMax, unit }) => ({
        name,
        note,
        amount,
        amountMax,
        unit,
    }));
    const stepsByRecipe = groupByRecipeId(stepRows, ({ content }) => ({ content }));
    const cooksByRecipe = groupByRecipeId(cookRows, ({ cookedAt, note }) => ({ cookedAt, note }));
    const tagsByRecipe = groupByRecipeId(tagRows, ({ name }) => name);

    const backupRecipes: BackupRecipe[] = recipeRows.map((recipe) => ({
        name: recipe.name,
        description: recipe.description,
        date: recipe.date,
        prepTime: recipe.prepTime,
        image: recipe.image,
        portions: recipe.portions,
        favorite: recipe.favorite,
        sourceUrl: recipe.sourceUrl,
        needsReview: recipe.needsReview,
        ingredients: ingredientsByRecipe.get(recipe.id) ?? [],
        steps: stepsByRecipe.get(recipe.id) ?? [],
        tags: tagsByRecipe.get(recipe.id) ?? [],
        cooks: cooksByRecipe.get(recipe.id) ?? [],
    }));

    return { version: 1, exportedAt: now.toISOString(), recipes: backupRecipes };
}

export function backupFileName(now: Date) {
    return `umai-zaloha-${pragueDate.format(now)}.json`;
}
