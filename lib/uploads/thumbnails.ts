import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createThumbnail } from "@/lib/recipes/shrink-image";
import { UPLOADS_DIR, uploadContentType } from "@/lib/uploads/uploads";

export const THUMBNAILS_DIR = path.join(UPLOADS_DIR, "thumbs");

/**
 * The card-sized copy of an upload, made on the first request and kept in uploads/thumbs, so existing
 * photos need no migration. A file sharp cannot read (e.g. HEIC) is served as it is.
 */
export async function readOrCreateThumbnail(
    originalPath: string,
    filename: string,
    thumbnailsDir = THUMBNAILS_DIR,
): Promise<{ body: Buffer; contentType: string }> {
    const thumbnailPath = path.join(thumbnailsDir, `${filename}.webp`);
    try {
        return { body: await readFile(thumbnailPath), contentType: "image/webp" };
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }

    const original = await readFile(originalPath);
    let thumbnail: Buffer;
    try {
        thumbnail = await createThumbnail(original);
    } catch {
        return { body: original, contentType: uploadContentType(filename) };
    }

    // Written next to it and renamed, so two requests at once never serve a half-written file.
    await mkdir(thumbnailsDir, { recursive: true });
    const temporaryPath = `${thumbnailPath}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, thumbnail);
    await rename(temporaryPath, thumbnailPath);
    return { body: thumbnail, contentType: "image/webp" };
}
