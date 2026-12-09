import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { asc, eq } from "drizzle-orm";
import { cooks, ingredients, recipeTags, recipes, shoppingItems, shoppingRecipes, steps, tags } from "@/db/schema";
import { listRecentCooks } from "@/lib/recipes/cooks";
import { parseScalable } from "@/lib/utils";
import { normalizeAmountMax } from "@/lib/recipes/amount-range";
import { clearRecipes, parseOptions, SAMPLE_RECIPES, seedDevData } from "./seed-dev-data.mjs";

// The script writes with plain SQL; use the same in-memory database the app modules use.
const sqlite = db.$client;

beforeEach(async () => {
    await db.delete(shoppingItems);
    await db.delete(recipes);
    await db.delete(tags);
});

describe("parseOptions", () => {
    it("keeps existing recipes by default", () => {
        expect(parseOptions([])).toEqual({ reset: false, clear: false });
    });

    it("resets with --reset", () => {
        expect(parseOptions(["--reset"])).toEqual({ reset: true, clear: false });
    });

    it("only clears with --clear", () => {
        expect(parseOptions(["--clear"])).toEqual({ reset: false, clear: true });
    });

    it("rejects --reset together with --clear", () => {
        expect(() => parseOptions(["--reset", "--clear"])).toThrow("zároveň");
    });

    it("rejects unknown arguments, so a typo does not run a different action", () => {
        expect(() => parseOptions(["--rest"])).toThrow("--rest");
    });
});

describe("seedDevData", () => {
    it("inserts every sample recipe with its ingredients and steps in order", async () => {
        seedDevData(sqlite);

        const stored = await db.select().from(recipes);
        expect(stored.map((recipe) => recipe.name)).toEqual(SAMPLE_RECIPES.map((recipe) => recipe.name));

        const ramen = stored.find((recipe) => recipe.name === "Tonkotsu ramen")!;
        const ramenIngredients = await db.select().from(ingredients).where(eq(ingredients.recipeId, ramen.id));
        const ramenSteps = await db
            .select()
            .from(steps)
            .where(eq(steps.recipeId, ramen.id))
            .orderBy(asc(steps.stepOrder));
        expect(ramenIngredients).toHaveLength(SAMPLE_RECIPES[0].ingredients.length);
        expect(ramenIngredients.find((ingredient) => ingredient.name === "česnek")).toMatchObject({
            amount: 6,
            amountMax: 8,
        });
        expect(ramenSteps.map((step) => step.content)).toEqual(SAMPLE_RECIPES[0].steps);
    });

    it("stores each tag once and links it to its recipes", async () => {
        seedDevData(sqlite);

        const storedTags = await db.select().from(tags);
        const distinctSampleTags = new Set(SAMPLE_RECIPES.flatMap((recipe) => recipe.tags));
        expect(storedTags).toHaveLength(distinctSampleTags.size);
        const linkCount = SAMPLE_RECIPES.reduce((sum, recipe) => sum + recipe.tags.length, 0);
        expect(await db.select().from(recipeTags)).toHaveLength(linkCount);
    });

    it("marks the sample favorites and records their cooks", async () => {
        const now = new Date("2026-12-07T12:00:00Z");
        seedDevData(sqlite, { now });

        const stored = await db.select().from(recipes);
        const favoriteNames = stored.filter((recipe) => recipe.favorite).map((recipe) => recipe.name);
        expect(favoriteNames).toEqual(SAMPLE_RECIPES.filter((recipe) => recipe.favorite).map((recipe) => recipe.name));
        expect(favoriteNames.length).toBeGreaterThan(0);

        const cookCount = SAMPLE_RECIPES.reduce((sum, recipe) => sum + (recipe.cookedDaysAgo?.length ?? 0), 0);
        expect(await db.select().from(cooks)).toHaveLength(cookCount);

        const expectedNoteCount = SAMPLE_RECIPES.filter((recipe) => recipe.noteOnLatestCook).length;
        expect(expectedNoteCount).toBeGreaterThan(0);
        expect((await db.select().from(cooks)).filter((cook) => cook.note !== null)).toHaveLength(expectedNoteCount);

        const recentlyCookedNames = (await listRecentCooks()).map(
            ({ recipeId }) => stored.find((recipe) => recipe.id === recipeId)!.name,
        );
        expect(recentlyCookedNames[0]).toBe("Kuřecí curry s rýží");
    });

    it("puts the first sample recipe and two own items on the shopping list", async () => {
        seedDevData(sqlite);

        const [firstRecipe] = await db.select().from(recipes).where(eq(recipes.name, SAMPLE_RECIPES[0].name));
        const listedRecipes = await db.select().from(shoppingRecipes);
        expect(listedRecipes).toMatchObject([{ recipeId: firstRecipe.id, portions: SAMPLE_RECIPES[0].portions }]);

        const items = await db.select().from(shoppingItems);
        const recipeItems = items.filter((item) => item.recipeId === firstRecipe.id);
        expect(recipeItems.map((item) => item.name)).toEqual(SAMPLE_RECIPES[0].ingredients.map((item) => item.name));
        expect(recipeItems[0]).toMatchObject({ amount: 1.5, unit: "kg", checked: false });
        expect(recipeItems.find((item) => item.name === "česnek")).toMatchObject({ amount: 6, amountMax: 8 });
        const ownItems = items.filter((item) => item.recipeId === null);
        expect(ownItems.map((item) => item.name)).toEqual(["Mléko", "Pečivo"]);
        expect(ownItems.every((item) => item.amount === null && item.unit === null)).toBe(true);
    });

    it("refuses to add duplicates when recipes already exist", () => {
        seedDevData(sqlite);

        expect(() => seedDevData(sqlite)).toThrow("--reset");
    });

    it("replaces existing recipes with --reset", async () => {
        seedDevData(sqlite);

        const { deletedCount } = seedDevData(sqlite, { reset: true });

        expect(deletedCount).toBe(SAMPLE_RECIPES.length);
        expect(await db.select().from(recipes)).toHaveLength(SAMPLE_RECIPES.length);
    });

    it("writes only ranges whose upper end is above the amount", () => {
        const ranges = SAMPLE_RECIPES.flatMap((recipe) => recipe.ingredients).filter(
            (ingredient) => ingredient.amountMax !== undefined,
        );

        expect(ranges.length).toBeGreaterThan(0);
        for (const ingredient of ranges) {
            expect(normalizeAmountMax(ingredient.amount, ingredient.amountMax)).toBe(ingredient.amountMax);
        }
    });

    it("writes only amounts the app can scale", () => {
        const texts = SAMPLE_RECIPES.flatMap((recipe) => [
            ...recipe.steps,
            ...recipe.ingredients.map((ingredient) => ingredient.note ?? ""),
        ]);

        const unparsed = texts.flatMap((text) =>
            parseScalable(text).filter((segment) => segment.type === "text" && /[{}]/.test(segment.value)),
        );

        expect(unparsed).toEqual([]);
    });
});

describe("clearRecipes", () => {
    it("deletes every recipe with its ingredients and steps", async () => {
        seedDevData(sqlite);

        expect(clearRecipes(sqlite)).toBe(SAMPLE_RECIPES.length);
        expect(await db.select().from(recipes)).toEqual([]);
        expect(await db.select().from(ingredients)).toEqual([]);
        expect(await db.select().from(steps)).toEqual([]);
        expect(await db.select().from(recipeTags)).toEqual([]);
        expect(await db.select().from(tags)).toEqual([]);
        expect(await db.select().from(cooks)).toEqual([]);
    });

    it("also deletes the shopping list, own items included", async () => {
        seedDevData(sqlite);

        clearRecipes(sqlite);

        expect(await db.select().from(shoppingRecipes)).toEqual([]);
        expect(await db.select().from(shoppingItems)).toEqual([]);
    });

    it("does nothing on an empty database", () => {
        expect(clearRecipes(sqlite)).toBe(0);
    });
});
