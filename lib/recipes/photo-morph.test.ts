import { describe, expect, it } from "vitest";
import { endPhotoMorph, isPhotoMorphing, startPhotoMorph } from "@/lib/recipes/photo-morph";

describe("photo morph", () => {
    it("morphs only the recipe whose card was tapped, until it ends", () => {
        startPhotoMorph(3);

        expect(isPhotoMorphing(4)).toBe(false);
        expect(isPhotoMorphing(3)).toBe(true);
        endPhotoMorph();
        expect(isPhotoMorphing(3)).toBe(false);
    });
});
