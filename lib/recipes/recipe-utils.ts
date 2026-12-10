import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { fetchPublicUrl, parseUrl } from "@/lib/import/recipe-source";

export async function saveImage(img: FormDataEntryValue | null): Promise<string | null> {
    if (img instanceof File) {
        const arrayBuffer = await img.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const ext = img.name.split(".").pop();
        const filename = `${crypto.randomUUID()}.${ext}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, filename), buffer);

        return `/uploads/${filename}`;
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

        const buffer = Buffer.from(await res.arrayBuffer());
        if (buffer.length === 0 || buffer.length > MAX_DOWNLOADED_IMAGE_BYTES) return null;

        const filename = `${crypto.randomUUID()}.${extension}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, filename), buffer);
        return `/uploads/${filename}`;
    } catch {
        return null;
    }
}
