import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { cooks, ingredients, recipes, steps, tags } from "@/db/schema";
import type { Backup, BackupRecipe } from "@/lib/backup/backup-format";
import { buildBackup } from "@/lib/backup/export-backup";
import { restoreBackup } from "@/lib/backup/restore-backup";
import * as tagModule from "@/lib/recipes/tags";

vi.mock("@/lib/recipes/tags", { spy: true });

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(tags);
    vi.mocked(tagModule.setRecipeTags).mockReset();
});

function backupRecipe(overrides: Partial<BackupRecipe> = {}): BackupRecipe {
    return {
        name: "Guacamole",
        description: "Rychlé",
        date: "2026-01-02",
        prepTime: 15,
        image: "guac.jpg",
        portions: 2,
        favorite: true,
        sourceUrl: null,
        needsReview: true,
        ingredients: [
            { name: "avokádo", note: "zralé", amount: 2, amountMax: null, unit: "ks" },
            { name: "limetka", note: null, amount: 10, amountMax: 12, unit: "ml" },
        ],
        steps: [{ content: "Rozmačkat." }, { content: "Podávat." }],
        tags: ["Aperitiv", "Zelené"],
        cooks: [{ cookedAt: "2026-02-03T12:00:00.000Z", note: "Víc soli" }],
        ...overrides,
    };
}

function backupOf(...recipeList: BackupRecipe[]): Backup {
    return { version: 1, exportedAt: "2026-12-10T10:00:00.000Z", recipes: recipeList };
}

async function countRecipes() {
    return (await db.select().from(recipes)).length;
}

describe("restoreBackup", () => {
    it("recreates a recipe with all its children into an empty database", async () => {
        const original = backupRecipe();

        expect(restoreBackup(backupOf(original))).toEqual({ added: 1, skipped: 0 });

        const restored = await buildBackup();
        expect(restored.recipes).toEqual([original]);
        const stepRows = await db.select().from(steps);
        expect(stepRows.map((step) => step.stepOrder).sort()).toEqual([0, 1]);
        expect(await db.select().from(ingredients)).toHaveLength(2);
        expect(await db.select().from(cooks)).toHaveLength(1);
    });

    it("skips every recipe when the same backup is restored again", async () => {
        const backup = backupOf(backupRecipe());
        restoreBackup(backup);

        expect(restoreBackup(backup)).toEqual({ added: 0, skipped: 1 });

        expect(await countRecipes()).toBe(1);
    });

    it("adds both of two same-named recipes inside one backup", () => {
        const backup = backupOf(backupRecipe({ name: "Svíčková" }), backupRecipe({ name: " svickova " }));

        expect(restoreBackup(backup)).toEqual({ added: 2, skipped: 0 });
        expect(restoreBackup(backup)).toEqual({ added: 0, skipped: 2 });
    });

    it("skips a recipe with the same sourceUrl even under another name", async () => {
        restoreBackup(backupOf(backupRecipe({ sourceUrl: "https://example.com/a" })));

        const result = restoreBackup(
            backupOf(backupRecipe({ name: "Jiný název", sourceUrl: "https://example.com/a" })),
        );

        expect(result).toEqual({ added: 0, skipped: 1 });
    });

    it("adds a recipe whose sourceUrl differs from an existing same-named recipe", async () => {
        restoreBackup(backupOf(backupRecipe({ sourceUrl: "https://example.com/a" })));

        const result = restoreBackup(backupOf(backupRecipe({ sourceUrl: "https://example.com/b" })));

        expect(result).toEqual({ added: 1, skipped: 0 });
        expect(await countRecipes()).toBe(2);
    });

    it("skips a recipe without sourceUrl when an existing recipe has the same name", async () => {
        restoreBackup(backupOf(backupRecipe({ sourceUrl: "https://example.com/a" })));

        const result = restoreBackup(backupOf(backupRecipe({ sourceUrl: null })));

        expect(result).toEqual({ added: 0, skipped: 1 });
    });

    it("reuses an existing tag with different case and diacritics", async () => {
        restoreBackup(backupOf(backupRecipe({ name: "První", tags: ["Polévka"] })));

        restoreBackup(backupOf(backupRecipe({ name: "Druhý", tags: ["polevka"] })));

        const tagRows = await db.select().from(tags);
        expect(tagRows.map((tag) => tag.name)).toEqual(["Polévka"]);
    });

    it("changes nothing when an error happens midway", async () => {
        const real = (await vi.importActual<typeof tagModule>("@/lib/recipes/tags")).setRecipeTags;
        let calls = 0;
        vi.mocked(tagModule.setRecipeTags).mockImplementation((...args) => {
            calls += 1;
            if (calls === 2) throw new Error("boom");
            real(...args);
        });
        const backup = backupOf(backupRecipe({ name: "První" }), backupRecipe({ name: "Druhý" }));

        expect(() => restoreBackup(backup)).toThrow("boom");

        expect(await countRecipes()).toBe(0);
        expect(await db.select().from(tags)).toHaveLength(0);
    });

    it("handles recipes without ingredients, steps and cooks", async () => {
        const bare = backupRecipe({ ingredients: [], steps: [], cooks: [], tags: [] });

        expect(restoreBackup(backupOf(bare))).toEqual({ added: 1, skipped: 0 });
    });
});
