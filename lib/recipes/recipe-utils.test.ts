import { rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { saveImage } from "@/lib/recipes/recipe-utils";

const savedFiles: string[] = [];

afterEach(async () => {
    await Promise.all(savedFiles.splice(0).map((file) => rm(file, { force: true })));
});

describe("saveImage", () => {
    it("stores an uploaded photo shrunk to WebP", async () => {
        const photo = await sharp({ create: { width: 2400, height: 3200, channels: 3, background: "#6e4422" } })
            .jpeg()
            .toBuffer();

        const saved = await saveImage(new File([new Uint8Array(photo)], "IMG_0001.JPG", { type: "image/jpeg" }));

        expect(saved).toMatch(/^\/uploads\/[0-9a-f-]+\.webp$/);
        const file = path.join(process.cwd(), "public", saved as string);
        savedFiles.push(file);
        expect(await sharp(file).metadata()).toMatchObject({ format: "webp", width: 1200, height: 1600 });
    });

    it("keeps an image URL from the form as it is", async () => {
        expect(await saveImage("https://example.com/photo.jpg")).toBe("https://example.com/photo.jpg");
    });
});
