import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
    MAX_VIDEO_FRAMES,
    MAX_VIDEO_SECONDS,
    MediaToolError,
    createMediaTools,
    runChildProcess,
    describeYtDlpError,
    frameTimestamps,
    subtitlesToText,
    type RunCommand,
} from "@/lib/share/media-tools";

describe("limits", () => {
    it("allows 20 minutes and 12 frames", () => {
        expect(MAX_VIDEO_SECONDS).toBe(1200);
        expect(MAX_VIDEO_FRAMES).toBe(12);
    });
});

describe("frameTimestamps", () => {
    it("spreads 12 frames evenly inside a minute", () => {
        const timestamps = frameTimestamps(60);
        expect(timestamps).toHaveLength(12);
        expect(timestamps.every((t) => t > 0 && t < 60)).toBe(true);
        const gaps = timestamps.slice(1).map((t, index) => t - timestamps[index]);
        expect(new Set(gaps.map((gap) => gap.toFixed(6))).size).toBe(1);
    });

    it("takes at most one frame per second of a short video", () => {
        const timestamps = frameTimestamps(5);
        expect(timestamps.length).toBeLessThanOrEqual(5);
        expect(timestamps.every((t) => t > 0 && t < 5)).toBe(true);
    });

    it("takes one frame inside a video shorter than a second", () => {
        expect(frameTimestamps(0.4)).toEqual([0.2]);
    });

    it("falls back to the first second when the duration is unknown", () => {
        expect(frameTimestamps(null)).toEqual([1]);
    });

    it("honours a custom maximum", () => {
        expect(frameTimestamps(600, 3)).toHaveLength(3);
    });
});

describe("subtitlesToText", () => {
    it("drops header, timings and tags and joins the spoken text", () => {
        const vtt = [
            "WEBVTT",
            "Kind: captions",
            "Language: cs",
            "",
            "1",
            "00:00:01.000 --> 00:00:03.000 align:start position:0%",
            "Nakrájíme <c>cibuli</c>",
            "",
            "00:00:03.000 --> 00:00:05.000",
            "<00:00:03.500><c>a</c> česnek &amp; sůl",
            "",
        ].join("\n");
        expect(subtitlesToText(vtt)).toBe("Nakrájíme cibuli a česnek & sůl");
    });

    it("removes tags hidden inside other tags", () => {
        const vtt = ["WEBVTT", "", "00:00:01.000 --> 00:00:02.000", "Sůl<<c>script>", ""].join("\n");
        expect(subtitlesToText(vtt)).toBe("Sůl");
    });

    it("keeps spoken numbers but drops cue numbers", () => {
        const vtt = [
            "WEBVTT",
            "",
            "1",
            "00:00:01.000 --> 00:00:02.000",
            "180",
            "",
            "2",
            "00:00:02.000 --> 00:00:03.000",
            "stupňů",
            "",
        ].join("\n");
        expect(subtitlesToText(vtt)).toBe("180 stupňů");
    });

    it("removes lines repeated by rolling auto captions", () => {
        const vtt = [
            "WEBVTT",
            "",
            "00:00:01.000 --> 00:00:02.000",
            "přidáme mouku",
            "",
            "00:00:02.000 --> 00:00:03.000",
            "přidáme mouku",
            "a vodu",
            "",
            "00:00:03.000 --> 00:00:04.000",
            "a vodu",
            "",
        ].join("\n");
        expect(subtitlesToText(vtt)).toBe("přidáme mouku a vodu");
    });
});

describe("describeYtDlpError", () => {
    it("explains a login requirement", () => {
        expect(describeYtDlpError("ERROR: login required, use --cookies")).toBe("Příspěvek vyžaduje přihlášení.");
        expect(describeYtDlpError("Use --cookies-from-browser")).toBe("Příspěvek vyžaduje přihlášení.");
    });

    it("explains a private video", () => {
        expect(describeYtDlpError("ERROR: Private video. Sign in")).toBe("Příspěvek je soukromý.");
    });

    it("explains an unsupported URL", () => {
        expect(describeYtDlpError("ERROR: Unsupported URL: https://x.cz")).toBe("Tenhle odkaz neumím stáhnout.");
    });

    it("prefers the unsupported URL message over words echoed from the URL", () => {
        expect(describeYtDlpError("ERROR: Unsupported URL: https://x/login")).toBe("Tenhle odkaz neumím stáhnout.");
    });

    it("falls back to a generic message", () => {
        expect(describeYtDlpError("something else")).toBe("Video se nepodařilo stáhnout.");
    });
});

describe("createMediaTools", () => {
    let dir: string;
    let calls: { file: string; args: string[]; env: Record<string, string> }[];

    beforeEach(async () => {
        dir = await mkdtemp(join(tmpdir(), "umai-media-test-"));
        calls = [];
    });

    afterEach(async () => {
        await rm(dir, { recursive: true, force: true });
    });

    function toolsWith(
        env: Record<string, string | undefined>,
        respond: (file: string, args: string[]) => Promise<string> | string = () => "",
    ) {
        const run: RunCommand = async (file, args, options) => {
            calls.push({ file, args, env: options.env });
            return respond(file, args);
        };
        return createMediaTools(env, run);
    }

    it("reads metadata from yt-dlp JSON with cookies and the URL after --", async () => {
        const tools = toolsWith({ YTDLP_PATH: "/opt/yt-dlp", YTDLP_COOKIES_FILE: "/c.txt" }, () =>
            JSON.stringify({
                title: "Guacamole",
                description: "Avokádo",
                duration: 95,
                thumbnail: "https://cdn.example/t.jpg",
                subtitles: { en: [{}] },
                automatic_captions: { cs: [{}], en: [{}] },
            }),
        );

        const metadata = await tools.readMetadata("https://example.com/v");

        expect(metadata).toEqual({
            title: "Guacamole",
            description: "Avokádo",
            durationSeconds: 95,
            thumbnailUrl: "https://cdn.example/t.jpg",
            subtitleLanguages: ["en", "cs"],
        });
        expect(calls[0].file).toBe("/opt/yt-dlp");
        expect(calls[0].args).toEqual([
            "--cookies",
            "/c.txt",
            "--js-runtimes",
            "node",
            "--dump-json",
            "--no-playlist",
            "--playlist-items",
            "1",
            "--skip-download",
            "--",
            "https://example.com/v",
        ]);
    });

    it("tolerates missing metadata fields", async () => {
        const tools = toolsWith({}, () => JSON.stringify({}));
        expect(await tools.readMetadata("https://example.com/v")).toEqual({
            title: "",
            description: "",
            durationSeconds: null,
            thumbnailUrl: null,
            subtitleLanguages: [],
        });
        expect(calls[0].file).toBe("yt-dlp");
    });

    it.each([[{ is_live: true }], [{ live_status: "is_live" }], [{ live_status: "is_upcoming" }]])(
        "refuses a live stream %o",
        async (liveFields) => {
            const tools = toolsWith({}, () => JSON.stringify({ title: "Vaříme živě", ...liveFields }));
            await expect(tools.readMetadata("https://example.com/v")).rejects.toThrow(
                new MediaToolError("Živé vysílání neumím zpracovat."),
            );
        },
    );

    it("accepts a finished stream", async () => {
        const tools = toolsWith({}, () => JSON.stringify({ title: "Záznam", is_live: false, live_status: "was_live" }));
        expect((await tools.readMetadata("https://example.com/v")).title).toBe("Záznam");
    });

    it("turns a failing yt-dlp into a MediaToolError with a Czech message", async () => {
        const tools = toolsWith({}, () => {
            throw Object.assign(new Error("failed"), { stderr: "ERROR: Private video" });
        });
        await expect(tools.readMetadata("https://example.com/v")).rejects.toThrow(MediaToolError);
        await expect(tools.readMetadata("https://example.com/v")).rejects.toThrow("Příspěvek je soukromý.");
    });

    it("reports a timeout", async () => {
        const tools = toolsWith({}, () => {
            throw Object.assign(new Error("timed out"), { killed: true, stderr: "" });
        });
        await expect(tools.readMetadata("https://example.com/v")).rejects.toThrow(
            "Stahování videa trvalo příliš dlouho.",
        );
    });

    it("prefers manual Czech subtitles and skips the automatic pass", async () => {
        const tools = toolsWith({}, async (_file, args) => {
            const template = args[args.indexOf("-o") + 1];
            await writeFile(template.replace("%(ext)s", "en.vtt"), "WEBVTT\n");
            await writeFile(template.replace("%(ext)s", "cs.vtt"), "WEBVTT\n");
            return "";
        });

        const path = await tools.downloadSubtitles("https://example.com/v", dir);

        expect(path).toBe(join(dir, "subs.cs.vtt"));
        expect(calls).toHaveLength(1);
        expect(calls[0].args).toEqual([
            "--js-runtimes",
            "node",
            "--ignore-errors",
            "--skip-download",
            "--no-playlist",
            "--write-subs",
            "--sub-langs",
            "cs,en",
            "--sub-format",
            "vtt",
            "-o",
            join(dir, "subs.%(ext)s"),
            "--",
            "https://example.com/v",
        ]);
    });

    it("falls back to automatic captions and returns null when there are none", async () => {
        const tools = toolsWith({}, async (_file, args) => {
            if (args.includes("--write-auto-subs")) {
                const template = args[args.indexOf("-o") + 1];
                await writeFile(template.replace("%(ext)s", "en.vtt"), "WEBVTT\n");
            }
            return "";
        });

        expect(await tools.downloadSubtitles("https://example.com/v", dir)).toBe(join(dir, "subs.en.vtt"));
        expect(calls).toHaveLength(2);
        expect(calls[1].args).toContain("--write-auto-subs");
        expect(calls[1].args).not.toContain("--write-subs");

        const emptyTools = toolsWith({}, () => "");
        const emptyDir = await mkdtemp(join(tmpdir(), "umai-media-empty-"));
        try {
            expect(await emptyTools.downloadSubtitles("https://example.com/v", emptyDir)).toBeNull();
        } finally {
            await rm(emptyDir, { recursive: true, force: true });
        }
    });

    it("downloads media as a single file at most 720p high", async () => {
        const tools = toolsWith({}, async (_file, args) => {
            const template = args[args.indexOf("-o") + 1];
            await writeFile(template.replace("%(ext)s", "mp4"), "x");
            return "";
        });

        const path = await tools.downloadMedia("https://example.com/v", dir);

        expect(path).toBe(join(dir, "media.mp4"));
        expect(calls[0].args).toEqual([
            "--js-runtimes",
            "node",
            "--no-playlist",
            "--playlist-items",
            "1",
            "-f",
            "bv*+ba/b",
            "-S",
            "res:720",
            "--max-filesize",
            "300M",
            "-o",
            join(dir, "media.%(ext)s"),
            "--",
            "https://example.com/v",
        ]);
    });

    it("extracts mono 16 kHz mp3 audio", async () => {
        const tools = toolsWith({ FFMPEG_PATH: "/opt/ffmpeg" });
        const path = await tools.extractAudio("/m/media.mp4", dir);
        expect(path).toBe(join(dir, "audio.mp3"));
        expect(calls[0].file).toBe("/opt/ffmpeg");
        expect(calls[0].args).toEqual([
            ...FFMPEG_QUIET_FLAGS,
            "-y",
            "-i",
            "/m/media.mp4",
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-b:a",
            "32k",
            join(dir, "audio.mp3"),
        ]);
    });

    it("extracts one scaled JPEG per timestamp", async () => {
        const tools = toolsWith({}, writeLastArgument);
        const paths = await tools.extractFrames("/m/media.mp4", dir, 4);

        expect(paths).toEqual([1, 2, 3, 4].map((n) => join(dir, `frame-${String(n).padStart(2, "0")}.jpg`)));
        expect(calls[0].file).toBe("ffmpeg");
        expect(calls[0].args).toEqual([
            ...FFMPEG_QUIET_FLAGS,
            "-y",
            "-ss",
            "0.5",
            "-i",
            "/m/media.mp4",
            "-frames:v",
            "1",
            "-vf",
            "scale='min(1024,iw)':'min(1024,ih)':force_original_aspect_ratio=decrease",
            "-q:v",
            "3",
            join(dir, "frame-01.jpg"),
        ]);
    });

    it("drops frames ffmpeg did not write", async () => {
        const tools = toolsWith({}, async (_file, args) => {
            if (args.includes("0.5")) await writeLastArgument(_file, args);
            return "";
        });
        const paths = await tools.extractFrames("/m/media.mp4", dir, 4);
        expect(paths).toEqual([join(dir, "frame-01.jpg")]);
    });

    it("fails when ffmpeg wrote no frame at all", async () => {
        const tools = toolsWith({}, () => "");
        await expect(tools.extractFrames("/m/media.mp4", dir, null)).rejects.toThrow(MediaToolError);
    });

    it("keeps trying automatic captions when the manual pass fails", async () => {
        const tools = toolsWith({}, async (_file, args) => {
            if (!args.includes("--write-auto-subs")) {
                throw Object.assign(new Error("failed"), { stderr: "ERROR: boom" });
            }
            const template = args[args.indexOf("-o") + 1];
            await writeFile(template.replace("%(ext)s", "cs.vtt"), "WEBVTT\n");
            return "";
        });
        expect(await tools.downloadSubtitles("https://example.com/v", dir)).toBe(join(dir, "subs.cs.vtt"));
        expect(calls).toHaveLength(2);
    });

    it("keeps the subtitles yt-dlp wrote before exiting with an error", async () => {
        const tools = toolsWith({}, async (_file, args) => {
            const template = args[args.indexOf("-o") + 1];
            await writeFile(template.replace("%(ext)s", "en.vtt"), "WEBVTT\n");
            throw Object.assign(new Error("failed"), { code: 1, stderr: "ERROR: HTTP Error 429" });
        });
        expect(await tools.downloadSubtitles("https://example.com/v", dir)).toBe(join(dir, "subs.en.vtt"));
        expect(calls).toHaveLength(1);
    });

    it("stops after a timeout instead of trying the automatic pass", async () => {
        const tools = toolsWith({}, () => {
            throw Object.assign(new Error("timed out"), { killed: true, stderr: "" });
        });
        expect(await tools.downloadSubtitles("https://example.com/v", dir)).toBeNull();
        expect(calls).toHaveLength(1);
    });

    it("gives child processes only a minimal environment", async () => {
        const tools = toolsWith(
            { PATH: "/usr/bin", HOME: "/home/u", ANTHROPIC_API_KEY: "secret", VAPID_PRIVATE_KEY: "secret" },
            () => "{}",
        );
        await tools.readMetadata("https://example.com/v");
        await tools.extractAudio("/m/media.mp4", dir);
        for (const call of calls) {
            expect(call.env).toEqual({ PATH: "/usr/bin", HOME: "/home/u" });
        }
    });
});

describe("runChildProcess", () => {
    let dir: string;

    beforeEach(async () => {
        dir = await mkdtemp(join(tmpdir(), "umai-run-test-"));
    });

    afterEach(async () => {
        await rm(dir, { recursive: true, force: true });
    });

    const env = { PATH: process.env.PATH ?? "" };

    it("returns stdout of a successful command", async () => {
        expect(
            await runChildProcess(process.execPath, ["-e", "process.stdout.write('ok')"], { timeoutMs: 5000, env }),
        ).toBe("ok");
    });

    it("keeps multibyte characters split across output chunks", async () => {
        const output = await runChildProcess(process.execPath, ["-e", "process.stdout.write('č'.repeat(200000))"], {
            timeoutMs: 5000,
            env,
        });
        expect(output).toBe("č".repeat(200000));
    });

    it("rejects with the exit code and stderr of a failing command", async () => {
        await expect(
            runChildProcess(process.execPath, ["-e", "process.stderr.write('boom'); process.exit(3)"], {
                timeoutMs: 5000,
                env,
            }),
        ).rejects.toMatchObject({ code: 3, stderr: "boom", killed: false });
    });

    it("rejects with ENOENT for a missing command", async () => {
        await expect(runChildProcess(join(dir, "missing-tool"), [], { timeoutMs: 5000, env })).rejects.toMatchObject({
            code: "ENOENT",
        });
    });

    it("runs the command at a lower priority", async () => {
        const script = "setTimeout(() => process.stdout.write(String(require('node:os').getPriority())), 200)";
        expect(await runChildProcess(process.execPath, ["-e", script], { timeoutMs: 5000, env })).toBe("10");
    });

    it("kills the whole process group on timeout", async () => {
        const pidFile = join(dir, "grandchild.pid");
        const script = [
            "const { spawn } = require('node:child_process');",
            "const { writeFileSync } = require('node:fs');",
            "const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });",
            `writeFileSync(${JSON.stringify(pidFile)}, String(child.pid));`,
            "setTimeout(() => {}, 60000);",
        ].join("\n");

        await expect(runChildProcess(process.execPath, ["-e", script], { timeoutMs: 1000, env })).rejects.toMatchObject(
            { killed: true },
        );

        const grandchildPid = Number(await readFile(pidFile, "utf8"));
        await expect.poll(() => isRunning(grandchildPid), { timeout: 3000 }).toBe(false);
    });
});

function isRunning(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch {
        return false;
    }
}

const FFMPEG_QUIET_FLAGS = ["-nostdin", "-loglevel", "error", "-nostats"];

async function writeLastArgument(_file: string, args: string[]) {
    await writeFile(args[args.length - 1], "jpeg");
    return "";
}
