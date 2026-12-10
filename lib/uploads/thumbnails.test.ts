import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { THUMBNAIL_MIN_SIDE } from "@/lib/recipes/shrink-image";
import { readOrCreateThumbnail } from "@/lib/uploads/thumbnails";

let uploadsDir: string;
let thumbnailsDir: string;

beforeEach(async () => {
    uploadsDir = await mkdtemp(path.join(tmpdir(), "umai-thumbnails-"));
    thumbnailsDir = path.join(uploadsDir, "thumbs");
});

afterEach(async () => {
    await rm(uploadsDir, { recursive: true, force: true });
});

async function saveUpload(filename: string, bytes: Buffer) {
    const filePath = path.join(uploadsDir, filename);
    await writeFile(filePath, bytes);
    return filePath;
}

function photo(width: number, height: number) {
    return sharp({ create: { width, height, channels: 3, background: "#b8552a" } })
        .webp()
        .toBuffer();
}

describe("readOrCreateThumbnail", () => {
    it("makes a card-sized WebP and keeps it in the thumbnails folder", async () => {
        const originalPath = await saveUpload("gulas.webp", await photo(1600, 1200));

        const thumbnail = await readOrCreateThumbnail(originalPath, "gulas.webp", thumbnailsDir);

        expect(thumbnail.contentType).toBe("image/webp");
        expect(await sharp(thumbnail.body).metadata()).toMatchObject({ height: THUMBNAIL_MIN_SIDE });
        expect(await readdir(thumbnailsDir)).toEqual(["gulas.webp.webp"]);
    });

    it("serves the kept thumbnail on the next request without reading the photo again", async () => {
        const originalPath = await saveUpload("gulas.webp", await photo(1600, 1200));
        const first = await readOrCreateThumbnail(originalPath, "gulas.webp", thumbnailsDir);
        await rm(originalPath);

        const second = await readOrCreateThumbnail(originalPath, "gulas.webp", thumbnailsDir);

        expect(second.body.equals(first.body)).toBe(true);
    });

    it("serves a photo sharp cannot read as it is", async () => {
        const heicBytes = Buffer.from("not-an-image-sharp-reads");
        const originalPath = await saveUpload("fotka.heic", heicBytes);

        const thumbnail = await readOrCreateThumbnail(originalPath, "fotka.heic", thumbnailsDir);

        expect(thumbnail).toEqual({ body: heicBytes, contentType: "application/octet-stream" });
    });

    it("fails for a missing photo", async () => {
        await expect(
            readOrCreateThumbnail(path.join(uploadsDir, "neexistuje.jpg"), "neexistuje.jpg", thumbnailsDir),
        ).rejects.toThrow();
    });

    it("leaves no temporary file behind", async () => {
        const originalPath = await saveUpload("gulas.webp", await photo(1600, 1200));

        await readOrCreateThumbnail(originalPath, "gulas.webp", thumbnailsDir);

        expect((await readdir(thumbnailsDir)).some((name) => name.endsWith(".tmp"))).toBe(false);
        expect(await readFile(path.join(thumbnailsDir, "gulas.webp.webp"))).toBeTruthy();
    });
});
