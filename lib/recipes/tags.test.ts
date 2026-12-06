import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recipeTags, recipes, tags } from "@/db/schema";
import { deleteUnusedTags, getRecipeTagNames, getTagsByRecipe, listTagNames, setRecipeTags } from "@/lib/recipes/tags";

async function insertRecipe(name: string) {
    const [recipe] = await db.insert(recipes).values({ name, portions: 2 }).returning();
    return recipe;
}

describe("recipe tags", () => {
    it("shares one tag row between recipes whose names match by key", async () => {
        const first = await insertRecipe("Svíčková");
        const second = await insertRecipe("Kulajda");
        setRecipeTags(db, first.id, ["Česká"]);
        setRecipeTags(db, second.id, ["česká", "Polévka"]);

        const rows = await db.select().from(tags);
        expect(rows.filter((row) => row.key === "ceska")).toHaveLength(1);
        expect(await getRecipeTagNames(second.id)).toEqual(["Česká", "Polévka"]);
        expect((await getTagsByRecipe()).get(first.id)).toEqual(["Česká"]);
    });

    it("removes an orphaned tag after its links are cleared", async () => {
        const recipe = await insertRecipe("Guláš");
        setRecipeTags(db, recipe.id, ["Maso"]);
        setRecipeTags(db, recipe.id, []);
        deleteUnusedTags(db);

        expect(await db.select().from(tags).where(eq(tags.key, "maso"))).toHaveLength(0);
    });

    it("lists tags by usage, then by name", async () => {
        const first = await insertRecipe("A");
        const second = await insertRecipe("B");
        setRecipeTags(db, first.id, ["Zeleninové", "Sladké"]);
        setRecipeTags(db, second.id, ["Zeleninové"]);

        const names = await listTagNames();
        expect(names.indexOf("Zeleninové")).toBeLessThan(names.indexOf("Sladké"));
    });

    it("cascades links when a recipe is deleted", async () => {
        const recipe = await insertRecipe("Smažák");
        setRecipeTags(db, recipe.id, ["Smažené"]);
        await db.delete(recipes).where(eq(recipes.id, recipe.id));

        expect(await db.select().from(recipeTags).where(eq(recipeTags.recipeId, recipe.id))).toHaveLength(0);
    });
});
