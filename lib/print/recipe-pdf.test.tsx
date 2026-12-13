import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { UPLOADS_DIR } from "@/lib/uploads/uploads";
import { renderRecipePdf } from "@/lib/print/recipe-pdf";
import type { RecipeWithDetails } from "@/lib/types";

const recipe: RecipeWithDetails = {
    id: 1,
    name: "Guacamole s pečenou kukuřicí",
    date: null,
    prepTime: 20,
    image: null,
    portions: 2,
    favorite: false,
    sourceUrl: "https://instagram.com/p/C9abcDEF123",
    needsReview: false,
    ingredients: [
        { id: 1, recipeId: 1, name: "Avokádo", note: "zralé", amount: 3, amountMax: null, unit: "ks" },
        { id: 2, recipeId: 1, name: "Limetka", note: null, amount: 0.5, amountMax: null, unit: "ks" },
    ],
    steps: [{ id: 1, recipeId: 1, stepOrder: 1, content: "Rozmačkejte avokádo s {1 lžičkou} soli." }],
    tags: ["Mexiko", "Rychlovka"],
    lastCookedAt: null,
    cookNotes: [{ cookId: 1, cookedAt: "2026-12-01T18:00:00.000Z", note: "Víc limetky." }],
};

describe("renderRecipePdf", () => {
    it("renders a one-page PDF", async () => {
        const pdf = await renderRecipePdf(recipe, { portions: 4, showPhoto: true });
        expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
        expect(pdf.toString("latin1").match(/\/Type \/Page\b/g)).toHaveLength(1);
        if (process.env.RECIPE_PDF_OUT) (await import("node:fs")).writeFileSync(process.env.RECIPE_PDF_OUT, pdf);
    });

    it("embeds an uploaded WebP photo as JPEG, unless it is turned off", async () => {
        const filename = `${randomUUID()}.webp`;
        await mkdir(UPLOADS_DIR, { recursive: true });
        await sharp({ create: { width: 40, height: 30, channels: 3, background: "#94bfa2" } })
            .webp()
            .toFile(path.join(UPLOADS_DIR, filename));
        try {
            const withPhoto = { ...recipe, image: `/uploads/${filename}` };
            const pdf = await renderRecipePdf(withPhoto, { portions: 2, showPhoto: true });
            expect(pdf.toString("latin1")).toContain("/DCTDecode");
            const withoutPhoto = await renderRecipePdf(withPhoto, { portions: 2, showPhoto: false });
            expect(withoutPhoto.toString("latin1")).not.toContain("/DCTDecode");
        } finally {
            await rm(path.join(UPLOADS_DIR, filename), { force: true });
        }
    });
});
