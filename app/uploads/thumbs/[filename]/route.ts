import { requireDevice } from "@/lib/auth/session";
import { readOrCreateThumbnail } from "@/lib/uploads/thumbnails";
import { resolveUploadPath, uploadNotFound, uploadResponse } from "@/lib/uploads/uploads";

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
    await requireDevice();
    const { filename } = await params;

    const originalPath = resolveUploadPath(filename);
    if (!originalPath) return uploadNotFound();

    try {
        const { body, contentType } = await readOrCreateThumbnail(originalPath, filename);
        return uploadResponse(body, contentType);
    } catch {
        return uploadNotFound();
    }
}
