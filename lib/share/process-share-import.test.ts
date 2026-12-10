import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { Anthropic } from "@anthropic-ai/sdk";
import type { ImportedRecipe, ImportResult } from "@/lib/import/claude-import";
import { MediaToolError, type MediaTools, type VideoMetadata } from "@/lib/share/media-tools";
import { processShareImport, type ShareImportDeps } from "@/lib/share/process-share-import";

const FRAME_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const FRAME_BASE64 = FRAME_BYTES.toString("base64");

const recipe: ImportedRecipe = {
    name: "Guacamole",
    description: null,
    portions: 2,
    prepTimeMinutes: 10,
    imageUrl: "https://example.com/guac.jpg",
    ingredients: [{ name: "Avokádo", amount: 2, amountMax: null, unit: "ks", note: null }],
    steps: ["Rozmačkejte {2} avokáda."],
    tags: ["Mexická"],
    noRecipeReason: null,
};

function videoMetadata(overrides: Partial<VideoMetadata> = {}): VideoMetadata {
    return {
        title: "Nejlepší guacamole",
        description: "Recept v popisku",
        durationSeconds: 60,
        thumbnailUrl: "https://cdn.example.com/thumb.jpg",
        subtitleLanguages: [],
        ...overrides,
    };
}

function fakeMedia(options: { metadata?: VideoMetadata; subtitles?: string | null } = {}) {
    const dirs: string[] = [];
    const media = {
        readMetadata: vi.fn(async () => options.metadata ?? videoMetadata()),
        downloadSubtitles: vi.fn(async (_url: string, dir: string) => {
            dirs.push(dir);
            if (options.subtitles == null) return null;
            const subtitlePath = join(dir, "subs.cs.vtt");
            await writeFile(subtitlePath, options.subtitles);
            return subtitlePath;
        }),
        downloadMedia: vi.fn(async (_url: string, dir: string) => {
            dirs.push(dir);
            const mediaPath = join(dir, "media.mp4");
            await writeFile(mediaPath, "video");
            return mediaPath;
        }),
        extractAudio: vi.fn(async (_mediaPath: string, dir: string) => {
            dirs.push(dir);
            const audioPath = join(dir, "audio.mp3");
            await writeFile(audioPath, "audio");
            return audioPath;
        }),
        extractFrames: vi.fn(async (_mediaPath: string, dir: string) => {
            dirs.push(dir);
            const framePaths = [join(dir, "frame-01.jpg"), join(dir, "frame-02.jpg")];
            for (const framePath of framePaths) await writeFile(framePath, FRAME_BYTES);
            return framePaths;
        }),
    } satisfies MediaTools;
    return { media, dirs };
}

function fakeDeps(media: MediaTools, overrides: Partial<ShareImportDeps> = {}) {
    return {
        media,
        transcribe: vi.fn(async () => "Dáme dvě avokáda a limetku."),
        requestRecipe: vi.fn(async (): Promise<ImportResult> => ({ ok: true, recipe })),
        fetchSource: vi.fn(async () => "Text stránky s receptem"),
        saveRecipe: vi.fn(async () => 42),
        downloadImage: vi.fn(async () => "/uploads/image.jpg"),
        listTags: vi.fn(async () => ["Mexická"]),
        ...overrides,
    } satisfies ShareImportDeps;
}

function sentContent(deps: ShareImportDeps) {
    const content = vi.mocked(deps.requestRecipe).mock.calls[0][0] as Anthropic.Beta.BetaContentBlockParam[];
    const text = content.find((block) => block.type === "text")?.text ?? "";
    const images = content.filter((block) => block.type === "image");
    return { text, images };
}

const tiktokJob = {
    url: "https://www.tiktok.com/@kuchar/video/1?is_from_webapp=1",
    sourceUrl: "https://tiktok.com/@kuchar/video/1",
};
const youtubeJob = { url: "https://youtu.be/abc?si=x", sourceUrl: "https://www.youtube.com/watch?v=abc" };

describe("processShareImport", () => {
    it("web URL uses the page source and saves the recipe", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media);
        const job = { url: "https://www.recepty.cz/guacamole?utm_source=x", sourceUrl: "https://recepty.cz/guacamole" };

        const result = await processShareImport(job, deps);

        expect(result).toEqual({ ok: true, recipeId: 42, recipeName: "Guacamole" });
        expect(deps.fetchSource).toHaveBeenCalledWith(new URL(job.url));
        expect(deps.requestRecipe).toHaveBeenCalledWith("Text stránky s receptem\n\nExistující štítky: Mexická", [
            "Mexická",
        ]);
        expect(deps.downloadImage).toHaveBeenCalledWith("https://example.com/guac.jpg");
        expect(deps.saveRecipe).toHaveBeenCalledWith(recipe, {
            sourceUrl: "https://recepty.cz/guacamole",
            image: "/uploads/image.jpg",
        });
        expect(media.readMetadata).not.toHaveBeenCalled();
    });

    it("web URL fails with the message of the page fetch", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media, {
            fetchSource: vi.fn(async () => {
                throw new Error("Stránka vrátila chybu 404.");
            }),
        });

        const result = await processShareImport(
            { url: "https://recepty.cz/x", sourceUrl: "https://recepty.cz/x" },
            deps,
        );

        expect(result).toEqual({ ok: false, error: "Stránka vrátila chybu 404." });
        expect(deps.requestRecipe).not.toHaveBeenCalled();
        expect(deps.saveRecipe).not.toHaveBeenCalled();
    });

    it("web URL without an image saves the recipe without downloading one", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media, {
            requestRecipe: vi.fn(async (): Promise<ImportResult> => ({
                ok: true,
                recipe: { ...recipe, imageUrl: null },
            })),
        });

        await processShareImport({ url: "https://recepty.cz/x", sourceUrl: "https://recepty.cz/x" }, deps);

        expect(deps.downloadImage).not.toHaveBeenCalled();
        expect(deps.saveRecipe).toHaveBeenCalledWith(expect.anything(), {
            sourceUrl: "https://recepty.cz/x",
            image: null,
        });
    });

    it("YouTube with subtitles skips transcription but still sends frames", async () => {
        const subtitles = "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nNakrájíme <c>avokádo</c>.\n";
        const { media } = fakeMedia({ subtitles });
        const deps = fakeDeps(media);

        const result = await processShareImport(youtubeJob, deps);

        expect(result).toEqual({ ok: true, recipeId: 42, recipeName: "Guacamole" });
        expect(media.readMetadata).toHaveBeenCalledWith(youtubeJob.url);
        expect(media.downloadSubtitles).toHaveBeenCalledWith(youtubeJob.url, expect.any(String));
        expect(media.downloadMedia).toHaveBeenCalledWith(youtubeJob.url, expect.any(String));
        expect(media.extractAudio).not.toHaveBeenCalled();
        expect(deps.transcribe).not.toHaveBeenCalled();
        const { text, images } = sentContent(deps);
        expect(text).toContain("Přepis řeči:\nNakrájíme avokádo.");
        expect(images).toHaveLength(2);
    });

    it("YouTube without subtitles downloads and transcribes the audio", async () => {
        const { media } = fakeMedia({ subtitles: null });
        const deps = fakeDeps(media);

        await processShareImport(youtubeJob, deps);

        expect(media.downloadSubtitles).toHaveBeenCalled();
        expect(media.downloadMedia).toHaveBeenCalledWith(youtubeJob.url, expect.any(String));
        expect(deps.transcribe).toHaveBeenCalled();
        expect(sentContent(deps).text).toContain("Přepis řeči:\nDáme dvě avokáda a limetku.");
    });

    it("TikTok downloads, transcribes and sends frames", async () => {
        const { media, dirs } = fakeMedia();
        const deps = fakeDeps(media);

        const result = await processShareImport(tiktokJob, deps);

        expect(result).toEqual({ ok: true, recipeId: 42, recipeName: "Guacamole" });
        expect(media.downloadSubtitles).not.toHaveBeenCalled();
        expect(media.downloadMedia).toHaveBeenCalledWith(tiktokJob.url, dirs[0]);
        expect(media.extractAudio).toHaveBeenCalledWith(join(dirs[0], "media.mp4"), dirs[0]);
        expect(deps.transcribe).toHaveBeenCalledWith(join(dirs[0], "audio.mp3"));
        expect(media.extractFrames).toHaveBeenCalledWith(join(dirs[0], "media.mp4"), dirs[0], 60);

        const { text, images } = sentContent(deps);
        expect(text).toContain(`Video z ${tiktokJob.url}`);
        expect(text).toContain("Název: Nejlepší guacamole");
        expect(text).toContain("Popisek:\nRecept v popisku");
        expect(text).toContain("Přepis řeči:\nDáme dvě avokáda a limetku.");
        expect(text).toContain("Existující štítky: Mexická");
        expect(images).toEqual([
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: FRAME_BASE64 } },
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: FRAME_BASE64 } },
        ]);
        expect(deps.requestRecipe).toHaveBeenCalledTimes(1);
        expect(deps.downloadImage).toHaveBeenCalledWith("https://cdn.example.com/thumb.jpg");
        expect(deps.saveRecipe).toHaveBeenCalledWith(recipe, {
            sourceUrl: tiktokJob.sourceUrl,
            image: "/uploads/image.jpg",
        });
    });

    it("without a transcriber the recipe comes from caption and frames", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media, { transcribe: null });

        const result = await processShareImport(tiktokJob, deps);

        expect(result.ok).toBe(true);
        expect(media.extractAudio).not.toHaveBeenCalled();
        const { text, images } = sentContent(deps);
        expect(text).toContain("Přepis řeči: není k dispozici");
        expect(text).toContain("Popisek:\nRecept v popisku");
        expect(images).toHaveLength(2);
    });

    it("music-only video with empty caption still sends frames", async () => {
        const { media } = fakeMedia({ metadata: videoMetadata({ description: "" }) });
        const deps = fakeDeps(media, { transcribe: vi.fn(async () => "  ") });

        await processShareImport(tiktokJob, deps);

        const { text, images } = sentContent(deps);
        expect(text).toContain("Popisek: není k dispozici");
        expect(text).toContain("Přepis řeči: není k dispozici");
        expect(images).toHaveLength(2);
    });

    it("too long video fails before download", async () => {
        const { media } = fakeMedia({ metadata: videoMetadata({ durationSeconds: 1201 }) });
        const deps = fakeDeps(media);

        const result = await processShareImport(youtubeJob, deps);

        expect(result).toEqual({ ok: false, error: "Video je delší než 20 minut." });
        expect(media.downloadSubtitles).not.toHaveBeenCalled();
        expect(media.downloadMedia).not.toHaveBeenCalled();
        expect(deps.requestRecipe).not.toHaveBeenCalled();
    });

    it("video without a known duration is processed", async () => {
        const { media } = fakeMedia({ metadata: videoMetadata({ durationSeconds: null }) });
        const deps = fakeDeps(media);

        const result = await processShareImport(tiktokJob, deps);

        expect(result.ok).toBe(true);
        expect(media.extractFrames).toHaveBeenCalledWith(expect.any(String), expect.any(String), null);
    });

    it("login error fails with Příspěvek vyžaduje přihlášení.", async () => {
        const { media } = fakeMedia();
        media.readMetadata.mockRejectedValue(new MediaToolError("Příspěvek vyžaduje přihlášení."));
        const deps = fakeDeps(media);

        const result = await processShareImport(
            { url: "https://www.instagram.com/reel/abc/", sourceUrl: "https://instagram.com/reel/abc" },
            deps,
        );

        expect(result).toEqual({ ok: false, error: "Příspěvek vyžaduje přihlášení." });
        expect(deps.saveRecipe).not.toHaveBeenCalled();
    });

    it("transcription failure fails with its message", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media, {
            transcribe: vi.fn(async () => {
                throw new MediaToolError("Přepis řeči selhal.");
            }),
        });

        const result = await processShareImport(tiktokJob, deps);

        expect(result).toEqual({ ok: false, error: "Přepis řeči selhal." });
    });

    it("no recipe in the answer fails with V podkladech není recept.", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media, {
            requestRecipe: vi.fn(async (): Promise<ImportResult> => ({
                ok: false,
                error: "V podkladech není recept.",
            })),
        });

        const result = await processShareImport(tiktokJob, deps);

        expect(result).toEqual({ ok: false, error: "V podkladech není recept." });
        expect(deps.downloadImage).not.toHaveBeenCalled();
        expect(deps.saveRecipe).not.toHaveBeenCalled();
    });

    it("temp dir is gone after success and after failure", async () => {
        const success = fakeMedia();
        await processShareImport(tiktokJob, fakeDeps(success.media));

        const failure = fakeMedia();
        failure.media.extractFrames.mockImplementation(async (_mediaPath: string, dir: string) => {
            failure.dirs.push(dir);
            throw new MediaToolError("Ze videa se nepodařilo získat žádný obraz.");
        });
        const failed = await processShareImport(tiktokJob, fakeDeps(failure.media));

        expect(failed).toEqual({ ok: false, error: "Ze videa se nepodařilo získat žádný obraz." });
        for (const dirs of [success.dirs, failure.dirs]) {
            expect(dirs.length).toBeGreaterThan(0);
            expect(new Set(dirs).size).toBe(1);
            expect(dirs[0].startsWith(join(tmpdir(), "umai-share-"))).toBe(true);
            expect(existsSync(dirs[0])).toBe(false);
        }
    });

    it("thumbnail download failure still saves the recipe without an image", async () => {
        const { media } = fakeMedia();
        const deps = fakeDeps(media, { downloadImage: vi.fn(async () => null) });

        const result = await processShareImport(tiktokJob, deps);

        expect(result).toEqual({ ok: true, recipeId: 42, recipeName: "Guacamole" });
        expect(deps.saveRecipe).toHaveBeenCalledWith(recipe, { sourceUrl: tiktokJob.sourceUrl, image: null });
    });

    it("video without a thumbnail ignores the image the model suggests", async () => {
        const { media } = fakeMedia({ metadata: videoMetadata({ thumbnailUrl: null }) });
        const deps = fakeDeps(media);

        await processShareImport(tiktokJob, deps);

        expect(deps.downloadImage).not.toHaveBeenCalled();
        expect(deps.saveRecipe).toHaveBeenCalledWith(recipe, { sourceUrl: tiktokJob.sourceUrl, image: null });
    });
});
