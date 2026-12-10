import { describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import * as recipeSource from "@/lib/import/recipe-source";
import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";
import type { ImportedRecipe } from "@/lib/import/claude-import";
import { getRecipeTagNames } from "@/lib/recipes/tags";
import { downloadRecipeImage } from "@/lib/recipes/recipe-utils";
import { saveImportedRecipe } from "@/lib/recipes/save-imported-recipe";

function importedRecipe(overrides: Partial<ImportedRecipe> = {}): ImportedRecipe {
    return {
        name: "Guacamole",
        description: "Krémová pomazánka",
        portions: 2,
        prepTimeMinutes: 10,
        imageUrl: null,
        noRecipeReason: null,
        ingredients: [
            { name: "Avokádo", amount: 2, amountMax: 3, unit: "ks", note: "zralé" },
            { name: "Sůl", amount: null, amountMax: null, unit: "dle chuti", note: null },
        ],
        steps: ["Rozmačkejte {2} avokáda.", "Osolte."],
        tags: ["Předkrm", "Rychlovka"],
        ...overrides,
    };
}

const options = { sourceUrl: "https://example.com/guacamole", image: null };

describe("saveImportedRecipe", () => {
    it("saves ingredients, steps and tags and marks the recipe for review", async () => {
        const id = await saveImportedRecipe(importedRecipe(), options);

        const recipe = db.select().from(recipes).where(eq(recipes.id, id)).get();
        expect(recipe).toMatchObject({ name: "Guacamole", portions: 2, prepTime: 10, needsReview: true });
        expect(recipe?.description).toBeNull();

        const savedIngredients = db.select().from(ingredients).where(eq(ingredients.recipeId, id)).all();
        expect(savedIngredients.map((i) => [i.name, i.amount, i.amountMax, i.unit, i.note])).toEqual([
            ["Avokádo", 2, 3, "ks", "zralé"],
            ["Sůl", null, null, "dle chuti", null],
        ]);

        const savedSteps = db.select().from(steps).where(eq(steps.recipeId, id)).orderBy(steps.stepOrder).all();
        expect(savedSteps.map((s) => s.content)).toEqual(["Rozmačkejte {2} avokáda.", "Osolte."]);
        expect(await getRecipeTagNames(id)).toEqual(["Předkrm", "Rychlovka"]);
    });

    it("stores the source URL and the image", async () => {
        const id = await saveImportedRecipe(importedRecipe(), { ...options, image: "/uploads/a.jpg" });

        const recipe = db.select().from(recipes).where(eq(recipes.id, id)).get();
        expect(recipe).toMatchObject({ sourceUrl: options.sourceUrl, image: "/uploads/a.jpg" });
    });

    it("drops a bad amount range", async () => {
        const id = await saveImportedRecipe(
            importedRecipe({
                ingredients: [{ name: "Mouka", amount: 100, amountMax: 100, unit: "g", note: null }],
            }),
            options,
        );

        const [ingredient] = db.select().from(ingredients).where(eq(ingredients.recipeId, id)).all();
        expect(ingredient.amountMax).toBeNull();
    });
});

describe("downloadRecipeImage", () => {
    it("returns null for a private host", async () => {
        expect(await downloadRecipeImage("http://127.0.0.1/photo.jpg")).toBeNull();
    });

    it("returns null for a response that is not an image", async () => {
        const html = new Response("<html></html>", { headers: { "content-type": "text/html" } });
        const fetchMock = vi.spyOn(recipeSource, "fetchPublicUrl").mockResolvedValue(html);

        expect(await downloadRecipeImage("https://example.com/page")).toBeNull();
        fetchMock.mockRestore();
    });
});
