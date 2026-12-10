import { isPrivateHost } from "@/lib/import/recipe-source";
import { enqueueShareImport } from "@/lib/share/share-imports";
import { notifyShareResult } from "@/lib/share/share-notify";
import { findDeviceIdByShareToken } from "@/lib/share/share-tokens";
import { extractSharedUrl } from "@/lib/share/shared-url";

function message(text: string, status: number): Response {
    return Response.json({ message: text }, { status });
}

function readBearerToken(request: Request): string | null {
    const match = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
    return match ? match[1] : null;
}

async function readSharedText(request: Request): Promise<string> {
    try {
        const body: unknown = await request.json();
        const url = (body as { url?: unknown } | null)?.url;
        return typeof url === "string" ? url : "";
    } catch {
        return "";
    }
}

export async function POST(request: Request): Promise<Response> {
    const token = readBearerToken(request);
    const deviceId = token ? await findDeviceIdByShareToken(token) : null;
    if (deviceId === null) return message("Neplatný token.", 401);

    const url = extractSharedUrl(await readSharedText(request));
    if (!url) return message("Ve sdíleném obsahu není odkaz.", 400);
    if (isPrivateHost(url.hostname)) return message("Adresy z lokální sítě nejsou povolené.", 400);

    const result = await enqueueShareImport(deviceId, url);
    if (result.kind === "duplicate") {
        const title = `Už uloženo: ${result.recipeName}`;
        await notifyShareResult(deviceId, {
            title,
            body: "",
            url: `/recipes/${result.recipeId}`,
            tag: `share-duplicate-${result.recipeId}`,
        });
        return message(title, 202);
    }
    return message("Posláno do Umai", 202);
}
