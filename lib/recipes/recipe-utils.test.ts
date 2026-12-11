import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { saveImage } from "@/lib/recipes/recipe-utils";
import { UPLOADS_DIR } from "@/lib/uploads/uploads";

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
        const file = path.join(process.cwd(), saved as string);
        savedFiles.push(file);
        expect(await sharp(file).metadata()).toMatchObject({ format: "webp", width: 1200, height: 1600 });
    });

    it("keeps a HEIC photo sharp cannot read as it came", async () => {
        const saved = await saveImage(new File(["heic-bytes"], "IMG_0002.HEIC", { type: "image/heic" }));

        expect(saved).toMatch(/^\/uploads\/[0-9a-f-]+\.heic$/);
        savedFiles.push(path.join(process.cwd(), saved as string));
    });

    it.each(["recept.html", "logo.svg", "bez-pripony"])("refuses %s and stores nothing", async (name) => {
        const before = await readdir(UPLOADS_DIR).catch(() => []);

        await expect(saveImage(new File(["<p>x</p>"], name))).rejects.toThrow("není obrázek");

        expect(await readdir(UPLOADS_DIR).catch(() => [])).toEqual(before);
    });

    it("keeps an image URL from the form as it is", async () => {
        expect(await saveImage("https://example.com/photo.jpg")).toBe("https://example.com/photo.jpg");
    });
});
