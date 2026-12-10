import { describe, expect, it } from "vitest";
import { parseBackup, type Backup, type BackupRecipe } from "@/lib/backup/backup-format";

const validBackup: Backup = {
    version: 1,
    exportedAt: "2026-12-10T10:00:00.000Z",
    recipes: [
        {
            name: "Palačinky",
            date: null,
            prepTime: null,
            image: null,
            portions: 4,
            favorite: false,
            sourceUrl: null,
            needsReview: false,
            ingredients: [{ name: "mouka", note: null, amount: 200, amountMax: null, unit: "g" }],
            steps: [{ content: "Smíchat." }],
            tags: ["sladké"],
            cooks: [{ cookedAt: "2026-12-01T10:00:00.000Z", note: null }],
        },
    ],
};

describe("parseBackup", () => {
    it("accepts a valid backup", () => {
        expect(parseBackup(JSON.stringify(validBackup))).toEqual(validBackup);
    });

    it("accepts a backup made before recipes lost their description and drops it", () => {
        const olderBackup = {
            ...validBackup,
            recipes: [{ ...validBackup.recipes[0], description: "Nedělní snídaně" }],
        };
        expect(parseBackup(JSON.stringify(olderBackup))).toEqual(validBackup);
    });

    it("returns null for text that is not JSON", () => {
        expect(parseBackup("nope")).toBeNull();
    });

    it("returns null for another version", () => {
        expect(parseBackup('{"version":2,"recipes":[]}')).toBeNull();
    });

    it("returns null when a recipe has no name", () => {
        const recipeWithoutName: Partial<BackupRecipe> = { ...validBackup.recipes[0] };
        delete recipeWithoutName.name;
        const broken = { ...validBackup, recipes: [recipeWithoutName] };
        expect(parseBackup(JSON.stringify(broken))).toBeNull();
    });
});
