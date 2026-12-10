import { describe, expect, it } from "vitest";
import { thumbnailSrc } from "@/lib/recipes/photo-src";

describe("thumbnailSrc", () => {
    it("points an uploaded photo to its thumbnail", () => {
        expect(thumbnailSrc("/uploads/02cf5b7c.webp")).toBe("/uploads/thumbs/02cf5b7c.webp");
    });

    it.each(["https://images.pexels.com/photos/1/a.jpeg", "/uploads/thumbs/a.webp", "/brand/umai.svg"])(
        "keeps %s as it is",
        (src) => {
            expect(thumbnailSrc(src)).toBe(src);
        },
    );
});
