import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import type { requestImportedRecipe } from "@/lib/import/claude-import";
import { buildImportMessage, buildVideoImportContent } from "@/lib/import/import-prompt";
import type { fetchRecipeSource } from "@/lib/import/recipe-source";
import type { downloadRecipeImage } from "@/lib/recipes/recipe-utils";
import type { saveImportedRecipe } from "@/lib/recipes/save-imported-recipe";
import type { listTagNames } from "@/lib/recipes/tags";
import { MAX_VIDEO_SECONDS, MediaToolError, subtitlesToText, type MediaTools } from "@/lib/share/media-tools";
import type { ShareImport } from "@/lib/share/share-imports";
import { classifySharedUrl, type SharedSourceKind } from "@/lib/share/shared-url";
import type { Transcriber } from "@/lib/share/transcribe";

export type ShareImportDeps = {
    media: MediaTools;
    transcribe: Transcriber | null;
    requestRecipe: typeof requestImportedRecipe;
    fetchSource: typeof fetchRecipeSource;
    saveRecipe: typeof saveImportedRecipe;
    downloadImage: typeof downloadRecipeImage;
    listTags: typeof listTagNames;
};

export type ShareImportResult = { ok: true; recipeId: number; recipeName: string } | { ok: false; error: string };

type PreparedImport = {
    content: string | Anthropic.Beta.BetaContentBlockParam[];
    imageUrl: (modelImageUrl: string | null) => string | null;
};

export async function processShareImport(
    job: Pick<ShareImport, "url" | "sourceUrl">,
    deps: ShareImportDeps,
): Promise<ShareImportResult> {
    const url = new URL(job.url);
    const kind = classifySharedUrl(url);
    const existingTags = await deps.listTags();

    let prepared: PreparedImport;
    try {
        prepared =
            kind === "web"
                ? await prepareWebImport(url, existingTags, deps)
                : await prepareVideoImport(job.url, kind, existingTags, deps);
    } catch (error) {
        if (error instanceof Error && (kind === "web" || error instanceof MediaToolError)) {
            return { ok: false, error: error.message };
        }
        throw error;
    }

    const result = await deps.requestRecipe(prepared.content, existingTags);
    if (!result.ok) return result;

    const imageUrl = prepared.imageUrl(result.recipe.imageUrl);
    const image = imageUrl ? await deps.downloadImage(imageUrl) : null;
    const recipeId = await deps.saveRecipe(result.recipe, { sourceUrl: job.sourceUrl, image });
    return { ok: true, recipeId, recipeName: result.recipe.name };
}

async function prepareWebImport(url: URL, existingTags: string[], deps: ShareImportDeps): Promise<PreparedImport> {
    const source = await deps.fetchSource(url);
    return {
        content: buildImportMessage(source, undefined, existingTags),
        imageUrl: (modelImageUrl) => modelImageUrl,
    };
}

async function prepareVideoImport(
    url: string,
    kind: Exclude<SharedSourceKind, "web">,
    existingTags: string[],
    deps: ShareImportDeps,
): Promise<PreparedImport> {
    const metadata = await deps.media.readMetadata(url);
    if (metadata.durationSeconds !== null && metadata.durationSeconds > MAX_VIDEO_SECONDS) {
        throw new MediaToolError("Video je delší než 20 minut.");
    }

    const dir = await mkdtemp(join(tmpdir(), "umai-share-"));
    try {
        let transcript = kind === "youtube" ? await readSubtitles(url, dir, deps.media) : null;
        let frames: string[] = [];
        if (!transcript) {
            const mediaPath = await deps.media.downloadMedia(url, dir);
            if (deps.transcribe) {
                transcript = await deps.transcribe(await deps.media.extractAudio(mediaPath, dir));
            }
            const framePaths = await deps.media.extractFrames(mediaPath, dir, metadata.durationSeconds);
            frames = await Promise.all(framePaths.map(async (path) => (await readFile(path)).toString("base64")));
        }

        return {
            content: buildVideoImportContent(
                { url, title: metadata.title, caption: metadata.description, transcript, frames },
                existingTags,
            ),
            imageUrl: () => metadata.thumbnailUrl,
        };
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

async function readSubtitles(url: string, dir: string, media: MediaTools): Promise<string | null> {
    const subtitlePath = await media.downloadSubtitles(url, dir);
    if (!subtitlePath) return null;
    return subtitlesToText(await readFile(subtitlePath, "utf8")) || null;
}
