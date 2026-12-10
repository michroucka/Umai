import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { cooks, recipes } from "@/db/schema";
import {
    COOK_NOTE_MAX_LENGTH,
    getLastCookedAt,
    getLastCookedAtByRecipe,
    insertCook,
    listCookNotes,
    listRecentCooks,
    listRecipeIdsCookedSince,
    normalizeCookNote,
    setCookNote,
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

describe("listRecentCooks", () => {
    it("lists each recipe once, the most recently cooked first", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        await insertRecipe("C");
        insertCook(a.id, day(1));
        insertCook(b.id, day(2));
        insertCook(a.id, day(3));

        expect(await listRecentCooks()).toEqual([
            { recipeId: a.id, lastCookedAt: day(3).toISOString() },
            { recipeId: b.id, lastCookedAt: day(2).toISOString() },
        ]);
    });

    it("returns at most 6 recipes by default", async () => {
        for (let n = 1; n <= 8; n++) {
            const recipe = await insertRecipe(`Recipe ${n}`);
            insertCook(recipe.id, day(n));
        }

        expect(await listRecentCooks()).toHaveLength(6);
    });

    it("drops the cooks of a deleted recipe", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        insertCook(a.id, day(1));
        insertCook(b.id, day(2));

        await db.delete(recipes).where(eq(recipes.id, a.id));

        expect((await listRecentCooks()).map((cook) => cook.recipeId)).toEqual([b.id]);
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

describe("insertCook", () => {
    it("returns the id of the inserted row", async () => {
        const recipe = await insertRecipe("A");
        const id = insertCook(recipe.id, day(1));

        const row = await db.select().from(cooks).where(eq(cooks.id, id)).get();
        expect(row?.recipeId).toBe(recipe.id);
    });
});

describe("normalizeCookNote", () => {
    it("trims the note", () => {
        expect(normalizeCookNote("  méně soli \n")).toBe("méně soli");
    });

    it("throws for a blank note", () => {
        expect(() => normalizeCookNote("   \n")).toThrow(Error);
    });

    it("accepts the maximum length and throws above it", () => {
        expect(normalizeCookNote("a".repeat(COOK_NOTE_MAX_LENGTH))).toHaveLength(1000);
        expect(() => normalizeCookNote("a".repeat(COOK_NOTE_MAX_LENGTH + 1))).toThrow(Error);
    });
});

describe("setCookNote", () => {
    it("stores the note and returns the recipe id", async () => {
        const recipe = await insertRecipe("A");
        const cookId = insertCook(recipe.id, day(1));

        expect(setCookNote(cookId, "méně soli")).toEqual({ recipeId: recipe.id });
        expect(await listCookNotes(recipe.id)).toEqual([{ cookId, cookedAt: day(1).toISOString(), note: "méně soli" }]);
    });

    it("returns null for an unknown cook", () => {
        expect(setCookNote(999999, "x")).toBeNull();
    });

    it("clears the note but keeps the cook", async () => {
        const recipe = await insertRecipe("A");
        const cookId = insertCook(recipe.id, day(1));
        setCookNote(cookId, "x");

        expect(setCookNote(cookId, null)).toEqual({ recipeId: recipe.id });
        expect(await listCookNotes(recipe.id)).toEqual([]);
        expect(await getLastCookedAt(recipe.id)).toBe(day(1).toISOString());
    });
});

describe("listCookNotes", () => {
    it("returns only noted cooks of that recipe, newest first", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        const old = insertCook(a.id, day(1));
        insertCook(a.id, day(2));
        const recent = insertCook(a.id, day(3));
        const other = insertCook(b.id, day(4));
        setCookNote(old, "old");
        setCookNote(recent, "recent");
        setCookNote(other, "other recipe");

        const notes = await listCookNotes(a.id);
        expect(notes.map((n) => n.note)).toEqual(["recent", "old"]);
    });
});

describe("getLastCookedAtByRecipe", () => {
    it("maps every cooked recipe to its last cook and leaves out the others", async () => {
        const a = await insertRecipe("A");
        const b = await insertRecipe("B");
        await insertRecipe("C");
        insertCook(a.id, day(1));
        insertCook(a.id, day(3));
        insertCook(b.id, day(2));

        expect(await getLastCookedAtByRecipe()).toEqual({
            [a.id]: day(3).toISOString(),
            [b.id]: day(2).toISOString(),
        });
    });
});
