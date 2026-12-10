import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { cooks, ingredients, recipes, recipeTags, steps, tags } from "@/db/schema";
import { parseBackup } from "@/lib/backup/backup-format";
import { backupFileName, buildBackup } from "@/lib/backup/export-backup";

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(tags);
});

async function insertFullRecipe() {
    const [recipe] = await db
        .insert(recipes)
        .values({
            name: "Guacamole",
            description: "Rychlé",
            date: "2026-01-02",
            prepTime: 15,
            image: "guac.jpg",
            portions: 2,
            favorite: true,
            sourceUrl: "https://example.com/guac",
            needsReview: true,
        })
        .returning();
    await db.insert(ingredients).values([
        { recipeId: recipe.id, name: "avokádo", note: "zralé", amount: 2, unit: "ks" },
        { recipeId: recipe.id, name: "limetka", amount: 10, amountMax: 12, unit: "ml" },
    ]);
    await db.insert(steps).values([
        { recipeId: recipe.id, stepOrder: 2, content: "Podávat." },
        { recipeId: recipe.id, stepOrder: 1, content: "Rozmačkat." },
    ]);
    const insertedTags = await db
        .insert(tags)
        .values([
            { name: "Zelené", key: "zelene" },
            { name: "Aperitiv", key: "aperitiv" },
        ])
        .returning();
    await db.insert(recipeTags).values(insertedTags.map((tag) => ({ recipeId: recipe.id, tagId: tag.id })));
    await db.insert(cooks).values({ recipeId: recipe.id, cookedAt: "2026-02-03T12:00:00.000Z", note: "Víc soli" });
}

describe("buildBackup", () => {
    it("exports a recipe with ordered children and no database ids", async () => {
        await insertFullRecipe();
        const now = new Date("2026-12-10T10:00:00Z");

        const backup = await buildBackup(now);

        expect(backup).toEqual({
            version: 1,
            exportedAt: "2026-12-10T10:00:00.000Z",
            recipes: [
                {
                    name: "Guacamole",
                    description: "Rychlé",
                    date: "2026-01-02",
                    prepTime: 15,
                    image: "guac.jpg",
                    portions: 2,
                    favorite: true,
                    sourceUrl: "https://example.com/guac",
                    needsReview: true,
                    ingredients: [
                        { name: "avokádo", note: "zralé", amount: 2, amountMax: null, unit: "ks" },
                        { name: "limetka", note: null, amount: 10, amountMax: 12, unit: "ml" },
                    ],
                    steps: [{ content: "Rozmačkat." }, { content: "Podávat." }],
                    tags: ["Aperitiv", "Zelené"],
                    cooks: [{ cookedAt: "2026-02-03T12:00:00.000Z", note: "Víc soli" }],
                },
            ],
        });
        expect(JSON.stringify(backup)).not.toMatch(/"id"|recipeId/);
    });

    it("round-trips through parseBackup", async () => {
        await insertFullRecipe();
        const backup = await buildBackup();

        expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
    });

    it("exports an empty database", async () => {
        const backup = await buildBackup();

        expect(backup.recipes).toEqual([]);
    });
});

describe("backupFileName", () => {
    it("uses the Prague date", () => {
        expect(backupFileName(new Date("2026-12-10T23:30:00Z"))).toBe("umai-zaloha-2026-12-11.json");
    });
});
