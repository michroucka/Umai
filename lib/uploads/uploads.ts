import path from "node:path";
import { NextResponse } from "next/server";

export const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

// Every upload gets a new random name and is never changed under it, so the browser may keep it for good.
// private: the photos sit behind device pairing, so a shared cache (Cloudflare) must not keep them.
export const UPLOAD_CACHE_CONTROL = "private, max-age=31536000, immutable";

const CONTENT_TYPES: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
};

/** The file's path, or null when the name would leave the uploads folder. */
export function resolveUploadPath(filename: string): string | null {
    const filePath = path.join(UPLOADS_DIR, filename);
    return path.dirname(filePath) === UPLOADS_DIR ? filePath : null;
}

export function uploadContentType(filename: string): string {
    return CONTENT_TYPES[path.extname(filename).slice(1).toLowerCase()] ?? "application/octet-stream";
}

export function uploadResponse(body: Buffer, contentType: string): NextResponse {
    return new NextResponse(new Uint8Array(body), {
        headers: { "Content-Type": contentType, "Cache-Control": UPLOAD_CACHE_CONTROL },
    });
}

export function uploadNotFound(): NextResponse {
    return new NextResponse("Not found", { status: 404 });
}
