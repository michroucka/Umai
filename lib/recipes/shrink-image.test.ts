import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MAX_IMAGE_SIDE, THUMBNAIL_MIN_SIDE, createThumbnail, shrinkImage } from "@/lib/recipes/shrink-image";

function solidImage(width: number, height: number) {
    return sharp({ create: { width, height, channels: 3, background: "#b8552a" } })
        .jpeg()
        .toBuffer();
}

describe("shrinkImage", () => {
    it("scales the longest side down and stores WebP", async () => {
        const shrunk = await shrinkImage(await solidImage(4000, 3000));

        const metadata = await sharp(shrunk).metadata();
        expect(metadata).toMatchObject({ format: "webp", width: MAX_IMAGE_SIDE, height: 1200 });
    });

    it("keeps a small image at its size", async () => {
        const metadata = await sharp(await shrinkImage(await solidImage(800, 600))).metadata();

        expect(metadata).toMatchObject({ width: 800, height: 600 });
    });

    it("turns the photo by its EXIF orientation", async () => {
        const rotatedPhoto = await sharp({ create: { width: 400, height: 200, channels: 3, background: "#000" } })
            .jpeg()
            .withMetadata({ orientation: 6 })
            .toBuffer();

        const metadata = await sharp(await shrinkImage(rotatedPhoto)).metadata();

        expect(metadata).toMatchObject({ width: 200, height: 400 });
    });

    it("rejects bytes that are not an image", async () => {
        await expect(shrinkImage(Buffer.from([1, 2, 3]))).rejects.toThrow();
    });
});

describe("createThumbnail", () => {
    it("scales the shorter side down to the thumbnail size, so a 4:3 crop stays sharp", async () => {
        const metadata = await sharp(await createThumbnail(await solidImage(1600, 1200))).metadata();

        expect(metadata).toMatchObject({
            format: "webp",
            width: (THUMBNAIL_MIN_SIDE * 4) / 3,
            height: THUMBNAIL_MIN_SIDE,
        });
    });

    it("keeps a portrait photo upright and its short side at the thumbnail size", async () => {
        const metadata = await sharp(await createThumbnail(await solidImage(1200, 1600))).metadata();

        expect(metadata).toMatchObject({ width: THUMBNAIL_MIN_SIDE, height: (THUMBNAIL_MIN_SIDE * 4) / 3 });
    });

    it("never enlarges a small photo", async () => {
        const metadata = await sharp(await createThumbnail(await solidImage(300, 200))).metadata();

        expect(metadata).toMatchObject({ width: 300, height: 200 });
    });
});
