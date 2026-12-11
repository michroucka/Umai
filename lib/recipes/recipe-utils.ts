import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { fetchPublicUrl } from "@/lib/import/recipe-source";
import { parseUrl } from "@/lib/import/parse-url";
import { shrinkImage } from "@/lib/recipes/shrink-image";
import { UPLOADS_DIR } from "@/lib/uploads/uploads";

export async function saveImage(img: FormDataEntryValue | null): Promise<string | null> {
    if (img instanceof File) {
        const buffer = Buffer.from(await img.arrayBuffer());
        return storeImage(buffer, img.name.split(".").pop() ?? "jpg");
    }
    return (img as string) || null;
}

const MAX_DOWNLOADED_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function downloadRecipeImage(url: string): Promise<string | null> {
    try {
        const parsed = parseUrl(url);
        if (!parsed) return null;
        const res = await fetchPublicUrl(parsed);
        if (!res.ok) return null;

        const mimeType = res.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
        const extension = IMAGE_EXTENSIONS[mimeType];
        if (!extension) return null;

        const declaredLength = Number(res.headers.get("content-length"));
        if (declaredLength > MAX_DOWNLOADED_IMAGE_BYTES) return null;

        const buffer = await readBodyWithLimit(res, MAX_DOWNLOADED_IMAGE_BYTES);
        if (!buffer || buffer.length === 0) return null;

        return await storeImage(buffer, extension);
    } catch {
        return null;
    }
}

async function readBodyWithLimit(res: Response, maxBytes: number): Promise<Buffer | null> {
    if (!res.body) return null;
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > maxBytes) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
    return Buffer.concat(chunks);
}

// Photo types phones make that sharp cannot read; any other file sharp rejects is not a photo.
const KEPT_ORIGINAL_EXTENSIONS = new Set(["heic", "heif"]);

// Stores the photo shrunk to WebP; a HEIC or HEIF photo sharp cannot read is kept as it came.
async function storeImage(buffer: Buffer, originalExtension: string): Promise<string> {
    let stored: { buffer: Buffer; extension: string };
    try {
        stored = { buffer: await shrinkImage(buffer), extension: "webp" };
    } catch {
        const extension = originalExtension.toLowerCase();
        if (!KEPT_ORIGINAL_EXTENSIONS.has(extension)) throw new Error("Soubor není obrázek.");
        stored = { buffer, extension };
    }

    const filename = `${crypto.randomUUID()}.${stored.extension}`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, filename), stored.buffer);
    return `/uploads/${filename}`;
}
