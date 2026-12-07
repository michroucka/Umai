import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { cooks, recipes } from "@/db/schema";
import {
    getLastCookedAt,
    insertCook,
    listRecentlyCookedRecipeIds,
    listRecipeIdsCookedSince,
} from "@/lib/recipes/cooks";

async function insertRecipe(name: string) {
    const [recipe] = await db.insert(recipes).values({ name, portions: 2 }).returning();
    return recipe;
}

function day(dayOfMonth: number) {
    return new Date(Date.UTC(2026, 11, dayOfMonth, 12));
}

beforeEach(async () => {
    await db.delete(recipes);
});

describe("listRecentlyCookedRecipeIds", () => {
    it("lists each recipe once, the most recently cooked first", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        await insertRecipe("C");
        insertCook(a.id, day(1));
        insertCook(b.id, day(2));
        insertCook(a.id, day(3));

        expect(await listRecentlyCookedRecipeIds()).toEqual([a.id, b.id]);
    });

    it("returns at most 6 recipes by default", async () => {
        for (let n = 1; n <= 8; n++) {
            const recipe = await insertRecipe(`Recipe ${n}`);
            insertCook(recipe.id, day(n));
        }

        expect(await listRecentlyCookedRecipeIds()).toHaveLength(6);
    });

    it("drops the cooks of a deleted recipe", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        insertCook(a.id, day(1));
        insertCook(b.id, day(2));

        await db.delete(recipes).where(eq(recipes.id, a.id));

        expect(await listRecentlyCookedRecipeIds()).toEqual([b.id]);
        expect((await db.select().from(cooks)).filter((cook) => cook.recipeId === a.id)).toEqual([]);
    });
});

describe("getLastCookedAt", () => {
    it("returns the latest cook as an ISO string, or null when never cooked", async () => {
        const a = await insertRecipe("A");
        const c = await insertRecipe("C");
        insertCook(a.id, day(1));
        insertCook(a.id, day(3));

        expect(await getLastCookedAt(a.id)).toBe(day(3).toISOString());
        expect(await getLastCookedAt(c.id)).toBeNull();
    });
});

describe("insertCook", () => {
    it("defaults to now", async () => {
        const a = await insertRecipe("A");
        const before = Date.now();
        insertCook(a.id);

        const cookedAt = await getLastCookedAt(a.id);
        expect(new Date(cookedAt!).getTime()).toBeGreaterThanOrEqual(before);
    });
});

describe("listRecipeIdsCookedSince", () => {
    it("returns each recipe cooked at or after the date once", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        await insertRecipe("C");
        insertCook(a.id, day(5));
        insertCook(a.id, day(6));
        insertCook(b.id, day(2));

        expect(await listRecipeIdsCookedSince(day(4))).toEqual([a.id]);
    });

    it("includes a cook exactly at the date", async () => {
        const a = await insertRecipe("A");
        insertCook(a.id, day(4));

        expect(await listRecipeIdsCookedSince(day(4))).toEqual([a.id]);
    });
});
