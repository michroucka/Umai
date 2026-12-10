import { spawn } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import { setPriority } from "node:os";
import { join } from "node:path";

export const MAX_VIDEO_SECONDS = 1200;
export const MAX_VIDEO_FRAMES = 12;

const METADATA_TIMEOUT_MS = 60_000;
const DOWNLOAD_TIMEOUT_MS = 180_000;
const FFMPEG_TIMEOUT_MS = 120_000;
const MAX_DOWNLOAD_SIZE = "300M";
const CHILD_ENV_KEYS = ["PATH", "HOME", "TMPDIR", "LANG"];
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
const FRAME_LONGEST_SIDE = 1024;
const SUBTITLE_LANGUAGES = ["cs", "en"];
const MEDIA_FORMAT = "bv*+ba/b";
const MEDIA_SORT = "res:720";
// Current yt-dlp needs a JS runtime to solve YouTube challenges and enables only deno by default.
const JS_RUNTIME_ARGS = ["--js-runtimes", "node"];
const SINGLE_VIDEO_ARGS = ["--no-playlist", "--playlist-items", "1"];
const LIVE_STATUSES = ["is_live", "is_upcoming"];
// Video work runs beside the web server on the NAS; lower priority keeps the app responsive.
const CHILD_PRIORITY = 10;
const FRAME_SCALE_FILTER = `scale='min(${FRAME_LONGEST_SIDE},iw)':'min(${FRAME_LONGEST_SIDE},ih)':force_original_aspect_ratio=decrease`;

export type VideoMetadata = {
    title: string;
    description: string;
    durationSeconds: number | null;
    thumbnailUrl: string | null;
    subtitleLanguages: string[];
};

export type MediaTools = {
    readMetadata(url: string): Promise<VideoMetadata>;
    downloadSubtitles(url: string, dir: string): Promise<string | null>;
    downloadMedia(url: string, dir: string): Promise<string>;
    extractAudio(mediaPath: string, dir: string): Promise<string>;
    extractFrames(mediaPath: string, dir: string, durationSeconds: number | null): Promise<string[]>;
};

export type RunCommand = (
    file: string,
    args: string[],
    options: { timeoutMs: number; env: Record<string, string> },
) => Promise<string>;

export class MediaToolError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = "MediaToolError";
    }
}

export function frameTimestamps(durationSeconds: number | null, max = MAX_VIDEO_FRAMES): number[] {
    if (durationSeconds === null || !(durationSeconds > 0)) return [1];
    const count = Math.max(1, Math.min(max, Math.floor(durationSeconds)));
    const step = durationSeconds / count;
    return Array.from({ length: count }, (_, index) => (index + 0.5) * step);
}

export function subtitlesToText(vtt: string): string {
    const lines: string[] = [];
    let inHeader = true;
    const trimmedLines = vtt.split(/\r?\n/).map((rawLine) => rawLine.trim());
    for (const [index, line] of trimmedLines.entries()) {
        if (inHeader) {
            if (line === "") inHeader = false;
            continue;
        }
        const isCueNumber = /^\d+$/.test(line) && trimmedLines[index + 1]?.includes("-->");
        if (line === "" || line.includes("-->") || isCueNumber || /^NOTE\b/.test(line)) {
            continue;
        }
        const text = decodeEntities(removeTags(line)).trim();
        if (text !== "" && text !== lines[lines.length - 1]) lines.push(text);
    }
    return lines.join(" ");
}

function removeTags(text: string): string {
    let previous: string;
    let current = text;
    do {
        previous = current;
        current = current.replace(/<[^<>]*>/g, "");
    } while (current !== previous);
    return current.replace(/[<>]/g, "");
}

function decodeEntities(text: string): string {
    return text
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}

export function describeYtDlpError(stderr: string): string {
    const text = stderr.toLowerCase();
    if (text.includes("unsupported url")) return "Tenhle odkaz neumím stáhnout.";
    if (text.includes("private video")) return "Příspěvek je soukromý.";
    if (text.includes("login") || text.includes("cookies")) return "Příspěvek vyžaduje přihlášení.";
    return "Video se nepodařilo stáhnout.";
}

type CommandFailure = { killed?: boolean; code?: unknown; stderr?: unknown };

// Like execFile, but the child leads its own process group, so a timeout also kills the ffmpeg that
// yt-dlp starts for merging instead of leaving it running.
export const runChildProcess: RunCommand = (file, args, { timeoutMs, env }) =>
    new Promise((resolve, reject) => {
        const child = spawn(file, args, {
            env: env as NodeJS.ProcessEnv,
            detached: true,
            stdio: ["ignore", "pipe", "pipe"],
        });
        let stdout = "";
        let stderr = "";
        let killed = false;
        let failure: Error | null = null;

        const killGroup = () => {
            killed = true;
            try {
                if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
            } catch {
                // The group is already gone.
            }
        };
        const timer = setTimeout(killGroup, timeoutMs);

        if (child.pid !== undefined) {
            try {
                setPriority(child.pid, CHILD_PRIORITY);
            } catch {
                // The child may have exited already; the priority is only a courtesy.
            }
        }

        const collect = (append: (chunk: string) => void) => (chunk: string) => {
            append(chunk);
            if (stdout.length + stderr.length > MAX_OUTPUT_BYTES && !failure) {
                failure = new Error(`${file} wrote more than ${MAX_OUTPUT_BYTES} bytes`);
                killGroup();
            }
        };
        child.stdout.setEncoding("utf8").on(
            "data",
            collect((chunk) => (stdout += chunk)),
        );
        child.stderr.setEncoding("utf8").on(
            "data",
            collect((chunk) => (stderr += chunk)),
        );

        child.on("error", (error) => {
            clearTimeout(timer);
            reject(Object.assign(error, { stdout, stderr, killed }));
        });
        child.on("close", (code, signal) => {
            clearTimeout(timer);
            if (code === 0 && !killed && !failure) {
                resolve(stdout);
                return;
            }
            const error = failure ?? new Error(`${file} exited with ${code ?? signal}`);
            reject(Object.assign(error, { code, signal, stdout, stderr, killed: killed && !failure }));
        });
    });

export function createMediaTools(
    env: Record<string, string | undefined> = process.env,
    run: RunCommand = runChildProcess,
): MediaTools {
    const ytDlpPath = env.YTDLP_PATH || "yt-dlp";
    const ffmpegPath = env.FFMPEG_PATH || "ffmpeg";
    // The server env holds API keys that yt-dlp and ffmpeg must never see.
    const childEnv: Record<string, string> = {};
    for (const key of CHILD_ENV_KEYS) {
        const value = env[key];
        if (value !== undefined) childEnv[key] = value;
    }
    const cookiesArgs = env.YTDLP_COOKIES_FILE ? ["--cookies", env.YTDLP_COOKIES_FILE] : [];

    async function runYtDlp(args: string[], timeoutMs: number): Promise<string> {
        try {
            return await run(ytDlpPath, [...cookiesArgs, ...JS_RUNTIME_ARGS, ...args], {
                timeoutMs,
                env: childEnv,
            });
        } catch (error) {
            throw toMediaToolError(error, describeYtDlpError);
        }
    }

    async function runFfmpeg(args: string[]): Promise<void> {
        try {
            await run(ffmpegPath, ["-nostdin", "-loglevel", "error", "-nostats", ...args], {
                timeoutMs: FFMPEG_TIMEOUT_MS,
                env: childEnv,
            });
        } catch (error) {
            throw toMediaToolError(error, () => "Ze videa se nepodařilo zpracovat zvuk ani obraz.");
        }
    }

    async function downloadSubtitleFiles(url: string, dir: string, automatic: boolean) {
        await runYtDlp(
            [
                // YouTube answers 429 for the auto-translated Czech track; without this the English one is lost too.
                "--ignore-errors",
                "--skip-download",
                "--no-playlist",
                automatic ? "--write-auto-subs" : "--write-subs",
                "--sub-langs",
                SUBTITLE_LANGUAGES.join(","),
                "--sub-format",
                "vtt",
                "-o",
                join(dir, "subs.%(ext)s"),
                "--",
                url,
            ],
            DOWNLOAD_TIMEOUT_MS,
        );
        return findSubtitleFile(dir);
    }

    return {
        async readMetadata(url) {
            const stdout = await runYtDlp(
                ["--dump-json", ...SINGLE_VIDEO_ARGS, "--skip-download", "--", url],
                METADATA_TIMEOUT_MS,
            );
            return parseMetadata(stdout);
        },

        async downloadSubtitles(url, dir) {
            // Missing subtitles must not fail the import: the audio can still be transcribed.
            for (const automatic of [false, true]) {
                try {
                    const path = await downloadSubtitleFiles(url, dir, automatic);
                    if (path) return path;
                } catch (error) {
                    if (isToolUnavailableOrTimedOut(error)) return null;
                    // With --ignore-errors yt-dlp still exits 1 when one language failed, after writing the others.
                    const path = await findSubtitleFile(dir);
                    if (path) return path;
                }
            }
            return null;
        },

        async downloadMedia(url, dir) {
            await runYtDlp(
                [
                    ...SINGLE_VIDEO_ARGS,
                    "-f",
                    MEDIA_FORMAT,
                    "-S",
                    MEDIA_SORT,
                    "--max-filesize",
                    MAX_DOWNLOAD_SIZE,
                    "-o",
                    join(dir, "media.%(ext)s"),
                    "--",
                    url,
                ],
                DOWNLOAD_TIMEOUT_MS,
            );
            const files = await readdir(dir);
            const media = files.find((name) => name.startsWith("media.") && !name.endsWith(".part"));
            if (!media) throw new MediaToolError("Video se nepodařilo stáhnout.");
            return join(dir, media);
        },

        async extractAudio(mediaPath, dir) {
            const audioPath = join(dir, "audio.mp3");
            await runFfmpeg(["-y", "-i", mediaPath, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "32k", audioPath]);
            return audioPath;
        },

        async extractFrames(mediaPath, dir, durationSeconds) {
            const framePaths: string[] = [];
            for (const [index, timestamp] of frameTimestamps(durationSeconds).entries()) {
                const framePath = join(dir, `frame-${String(index + 1).padStart(2, "0")}.jpg`);
                await runFfmpeg([
                    "-y",
                    "-ss",
                    String(timestamp),
                    "-i",
                    mediaPath,
                    "-frames:v",
                    "1",
                    "-vf",
                    FRAME_SCALE_FILTER,
                    "-q:v",
                    "3",
                    framePath,
                ]);
                if (await fileHasContent(framePath)) framePaths.push(framePath);
            }
            if (framePaths.length === 0) {
                throw new MediaToolError("Ze videa se nepodařilo získat žádný obraz.");
            }
            return framePaths;
        },
    };
}

// ffmpeg exits 0 without output when -ss lies past the end of the stream.
async function fileHasContent(path: string): Promise<boolean> {
    try {
        return (await stat(path)).size > 0;
    } catch {
        return false;
    }
}

function isToolUnavailableOrTimedOut(error: unknown): boolean {
    const failure = ((error as Error | undefined)?.cause ?? {}) as CommandFailure;
    return failure.killed === true || failure.code === "ENOENT";
}

function toMediaToolError(error: unknown, describeStderr: (stderr: string) => string) {
    if (error instanceof MediaToolError) return error;
    const failure = (error ?? {}) as CommandFailure;
    if (failure.killed) {
        return new MediaToolError("Stahování videa trvalo příliš dlouho.", { cause: error });
    }
    if (failure.code === "ENOENT") {
        return new MediaToolError("Na serveru chybí nástroj pro zpracování videa.", {
            cause: error,
        });
    }
    const stderr = typeof failure.stderr === "string" ? failure.stderr : "";
    return new MediaToolError(describeStderr(stderr), { cause: error });
}

function parseMetadata(stdout: string): VideoMetadata {
    let json: Record<string, unknown>;
    try {
        json = JSON.parse(stdout) as Record<string, unknown>;
    } catch (error) {
        throw new MediaToolError("Video se nepodařilo stáhnout.", { cause: error });
    }
    if (json.is_live === true || LIVE_STATUSES.includes(String(json.live_status))) {
        throw new MediaToolError("Živé vysílání neumím zpracovat.");
    }
    const duration = json.duration;
    const languages = new Set([
        ...Object.keys(asRecord(json.subtitles)),
        ...Object.keys(asRecord(json.automatic_captions)),
    ]);
    return {
        title: typeof json.title === "string" ? json.title : "",
        description: typeof json.description === "string" ? json.description : "",
        durationSeconds: typeof duration === "number" && duration > 0 ? duration : null,
        thumbnailUrl: typeof json.thumbnail === "string" ? json.thumbnail : null,
        subtitleLanguages: [...languages],
    };
}

function asRecord(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

async function findSubtitleFile(dir: string): Promise<string | null> {
    const files = await readdir(dir);
    for (const language of SUBTITLE_LANGUAGES) {
        const match = files.find((name) => name.startsWith(`subs.${language}`) && name.endsWith(".vtt"));
        if (match) return join(dir, match);
    }
    return null;
}
