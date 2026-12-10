import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { fetchPublicUrl } from "@/lib/import/recipe-source";
import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";
import type { ImportedRecipe } from "@/lib/import/claude-import";
import { getRecipeTagNames } from "@/lib/recipes/tags";
import { downloadRecipeImage } from "@/lib/recipes/recipe-utils";
import { saveImportedRecipe } from "@/lib/recipes/save-imported-recipe";

vi.mock("@/lib/import/recipe-source", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/lib/import/recipe-source")>()),
    fetchPublicUrl: vi.fn(),
}));

function importedRecipe(overrides: Partial<ImportedRecipe> = {}): ImportedRecipe {
    return {
        name: "Guacamole",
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

    it.each([
        [500, 99],
        [0, 1],
        [2.4, 2],
    ])("clamps %d portions to %d", async (portions, expected) => {
        const id = await saveImportedRecipe(importedRecipe({ portions }), options);

        const recipe = db.select().from(recipes).where(eq(recipes.id, id)).get();
        expect(recipe?.portions).toBe(expected);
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
    const fetchMock = vi.mocked(fetchPublicUrl);
    const savedFiles: string[] = [];

    afterEach(async () => {
        fetchMock.mockReset();
        await Promise.all(savedFiles.splice(0).map((file) => rm(file, { force: true })));
    });

    function respond(body: BodyInit | null, headers: Record<string, string>, init: ResponseInit = {}) {
        fetchMock.mockResolvedValue(new Response(body, { headers, ...init }));
    }

    function streamOfChunks(chunkCount: number, chunkBytes: number) {
        let sent = 0;
        return new ReadableStream<Uint8Array>({
            pull(controller) {
                if (sent++ === chunkCount) return controller.close();
                controller.enqueue(new Uint8Array(chunkBytes));
            },
        });
    }

    it("returns null for a private host without fetching a body", async () => {
        fetchMock.mockRejectedValue(new Error("Adresy z lokální sítě nejsou povolené."));

        expect(await downloadRecipeImage("http://127.0.0.1/photo.jpg")).toBeNull();
        expect(fetchMock).toHaveBeenCalledOnce();
    });

    it("returns null for a response that is not an image", async () => {
        respond("<html></html>", { "content-type": "text/html" });

        expect(await downloadRecipeImage("https://example.com/page")).toBeNull();
        expect(fetchMock).toHaveBeenCalledOnce();
    });

    it("returns null for an unsuccessful response", async () => {
        respond("nope", { "content-type": "image/jpeg" }, { status: 404 });

        expect(await downloadRecipeImage("https://example.com/missing.jpg")).toBeNull();
    });

    it("returns null when content-length is over the limit", async () => {
        respond(new Uint8Array(10), { "content-type": "image/png", "content-length": String(6 * 1024 * 1024) });

        expect(await downloadRecipeImage("https://example.com/big.png")).toBeNull();
    });

    it("stops reading a body that grows past the limit without content-length", async () => {
        const stream = streamOfChunks(100, 1024 * 1024);
        respond(stream, { "content-type": "image/jpeg" });

        expect(await downloadRecipeImage("https://example.com/endless.jpg")).toBeNull();
        expect(stream.locked).toBe(true);
    });

    it("saves a downloaded photo shrunk to WebP", async () => {
        const photo = await sharp({ create: { width: 3200, height: 2400, channels: 3, background: "#d98b3a" } })
            .jpeg()
            .toBuffer();
        respond(new Uint8Array(photo), { "content-type": "image/jpeg" });

        const saved = await downloadRecipeImage("https://example.com/photo.jpg");

        expect(saved).toMatch(/^\/uploads\/[0-9a-f-]+\.webp$/);
        const file = path.join(process.cwd(), "public", saved as string);
        savedFiles.push(file);
        expect(await sharp(file).metadata()).toMatchObject({ format: "webp", width: 1600, height: 1200 });
    });

    it("keeps a file sharp cannot read as it came", async () => {
        respond(new Uint8Array([1, 2, 3]), { "content-type": "image/webp; charset=binary" });

        const saved = await downloadRecipeImage("https://example.com/photo.webp");

        expect(saved).toMatch(/^\/uploads\/[0-9a-f-]+\.webp$/);
        const file = path.join(process.cwd(), "public", saved as string);
        savedFiles.push(file);
        expect(existsSync(file)).toBe(true);
    });
});
