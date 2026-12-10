import { describe, expect, it } from "vitest";
import { endPhotoMorph, isPhotoMorphing, startPhotoMorph, takePhotoMorphForSkeleton } from "@/lib/recipes/photo-morph";

describe("photo morph", () => {
    it("morphs only the recipe whose card was tapped, until it ends", () => {
        startPhotoMorph(3, null);

        expect(isPhotoMorphing(4)).toBe(false);
        expect(isPhotoMorphing(3)).toBe(true);
        endPhotoMorph();
        expect(isPhotoMorphing(3)).toBe(false);
    });

    it("gives the tapped photo to the detail skeleton, which takes the morph from the detail", () => {
        startPhotoMorph(3, "/uploads/a.jpg");

        expect(takePhotoMorphForSkeleton(4)).toBeNull();
        expect(takePhotoMorphForSkeleton(3)).toEqual({ image: "/uploads/a.jpg" });
        expect(takePhotoMorphForSkeleton(3)).toEqual({ image: "/uploads/a.jpg" });
        expect(isPhotoMorphing(3)).toBe(false);
    });

    it("lets the next tap morph again after the skeleton took one", () => {
        startPhotoMorph(3, null);
        takePhotoMorphForSkeleton(3);

        startPhotoMorph(3, null);

        expect(isPhotoMorphing(3)).toBe(true);
    });
});
