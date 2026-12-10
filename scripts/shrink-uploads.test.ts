import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseOptions, shrinkUploads } from "./shrink-uploads.mjs";

let uploadsDir: string;

beforeEach(async () => {
    uploadsDir = await mkdtemp(path.join(os.tmpdir(), "umai-shrink-"));
});

afterEach(async () => {
    await rm(uploadsDir, { recursive: true, force: true });
});

async function writePhoto(name: string, width: number, height: number) {
    // Noise, so the JPEG is large like a real photo and not a tiny solid colour.
    const pixels = Buffer.alloc(width * height * 3);
    for (let i = 0; i < pixels.length; i++) pixels[i] = (i * 2654435761) >>> 24;
    const photo = await sharp(pixels, { raw: { width, height, channels: 3 } })
        .jpeg({ quality: 95 })
        .toBuffer();
    await writeFile(path.join(uploadsDir, name), photo);
    return photo.length;
}

describe("shrinkUploads", () => {
    it("only reports without --apply", async () => {
        const before = await writePhoto("big.jpg", 3200, 2400);

        const results = await shrinkUploads(uploadsDir, { apply: false });

        expect(results).toEqual([{ file: "big.jpg", before, after: expect.any(Number) }]);
        expect((await readFile(path.join(uploadsDir, "big.jpg"))).length).toBe(before);
    });

    it("rewrites a big photo in place, keeping its name and format", async () => {
        await writePhoto("big.jpg", 3200, 2400);

        await shrinkUploads(uploadsDir, { apply: true });

        const metadata = await sharp(path.join(uploadsDir, "big.jpg")).metadata();
        expect(metadata).toMatchObject({ format: "jpeg", width: 1600, height: 1200 });
    });

    it("skips files that are not photos or cannot be read", async () => {
        await writeFile(path.join(uploadsDir, ".gitkeep"), "");
        await writeFile(path.join(uploadsDir, "broken.jpg"), "not an image");

        const results = await shrinkUploads(uploadsDir, { apply: true });

        expect(results).toEqual([{ file: "broken.jpg", before: 12, after: null, error: expect.any(String) }]);
        expect(await readFile(path.join(uploadsDir, "broken.jpg"), "utf8")).toBe("not an image");
    });
});

describe("parseOptions", () => {
    it("accepts --apply and refuses anything else", () => {
        expect(parseOptions([])).toEqual({ apply: false });
        expect(parseOptions(["--apply"])).toEqual({ apply: true });
        expect(() => parseOptions(["--force"])).toThrow("Neznámý argument");
    });
});
