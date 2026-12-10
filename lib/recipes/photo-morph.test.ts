import { describe, expect, it } from "vitest";
import { endPhotoMorph, getMorphingPhoto, isPhotoMorphing, startPhotoMorph } from "@/lib/recipes/photo-morph";

describe("photo morph", () => {
    it("morphs only the recipe whose card was tapped, until it ends", () => {
        startPhotoMorph(3, null);

        expect(isPhotoMorphing(4)).toBe(false);
        expect(isPhotoMorphing(3)).toBe(true);
        endPhotoMorph();
        expect(isPhotoMorphing(3)).toBe(false);
    });

    it("keeps the tapped photo for the detail skeleton", () => {
        startPhotoMorph(3, "/uploads/a.jpg");

        expect(getMorphingPhoto(3)).toEqual({ recipeId: 3, image: "/uploads/a.jpg" });
        expect(getMorphingPhoto(4)).toBeNull();
        endPhotoMorph();
        expect(getMorphingPhoto(3)).toBeNull();
    });
});
