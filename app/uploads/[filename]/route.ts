import { readFile } from "fs/promises";
import { requireDevice } from "@/lib/auth/session";
import { resolveUploadPath, uploadContentType, uploadNotFound, uploadResponse } from "@/lib/uploads/uploads";

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
    await requireDevice();
    const { filename } = await params;

    const filePath = resolveUploadPath(filename);
    if (!filePath) return uploadNotFound();

    try {
        return uploadResponse(await readFile(filePath), uploadContentType(filename));
    } catch {
        return uploadNotFound();
    }
}
