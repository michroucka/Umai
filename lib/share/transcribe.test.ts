import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MediaToolError } from "./media-tools";
import { createTranscriber } from "./transcribe";

describe("createTranscriber", () => {
    let dir: string;
    let audioPath: string;

    beforeEach(async () => {
        dir = await mkdtemp(path.join(tmpdir(), "umai-transcribe-test-"));
        audioPath = path.join(dir, "audio.mp3");
        await writeFile(audioPath, "fake audio");
    });

    afterEach(async () => {
        await rm(dir, { recursive: true, force: true });
    });

    function jsonResponse(body: unknown, status = 200) {
        return new Response(JSON.stringify(body), { status });
    }

    it("returns null without TRANSCRIPTION_URL", () => {
        expect(createTranscriber({})).toBeNull();
    });

    it("posts the file and model to the transcription endpoint", async () => {
        const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ text: "ahoj" }));
        const transcribe = createTranscriber(
            { TRANSCRIPTION_URL: "http://whisper:8000/", TRANSCRIPTION_MODEL: "my-model" },
            fetchImpl,
        )!;

        await transcribe(audioPath);

        const [url, init] = fetchImpl.mock.calls[0];
        expect(url).toBe("http://whisper:8000/v1/audio/transcriptions");
        expect(init.method).toBe("POST");
        const body = init.body as FormData;
        expect(body.get("model")).toBe("my-model");
        const file = body.get("file") as File;
        expect(file.name).toBe("audio.mp3");
        expect(await file.text()).toBe("fake audio");
    });

    it("uses the default model without TRANSCRIPTION_MODEL", async () => {
        const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ text: "x" }));
        await createTranscriber({ TRANSCRIPTION_URL: "http://whisper:8000" }, fetchImpl)!(audioPath);

        const body = fetchImpl.mock.calls[0][1].body as FormData;
        expect(body.get("model")).toBe("deepdml/faster-whisper-large-v3-turbo-ct2");
    });

    it("returns the text", async () => {
        const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ text: "  Smícháme mouku.  " }));
        const transcribe = createTranscriber({ TRANSCRIPTION_URL: "http://whisper:8000" }, fetchImpl)!;

        await expect(transcribe(audioPath)).resolves.toBe("Smícháme mouku.");
    });

    it("throws the Czech error on 500", async () => {
        const fetchImpl = vi.fn().mockResolvedValue(new Response("boom", { status: 500 }));
        const transcribe = createTranscriber({ TRANSCRIPTION_URL: "http://whisper:8000" }, fetchImpl)!;

        await expect(transcribe(audioPath)).rejects.toMatchObject({
            name: "MediaToolError",
            message: "Přepis řeči selhal.",
        });
    });

    it("throws the Czech error on a network failure and keeps the cause", async () => {
        const networkError = new TypeError("fetch failed");
        const fetchImpl = vi.fn().mockRejectedValue(networkError);
        const transcribe = createTranscriber({ TRANSCRIPTION_URL: "http://whisper:8000" }, fetchImpl)!;

        const error = await transcribe(audioPath).catch((caught) => caught);
        expect(error).toBeInstanceOf(MediaToolError);
        expect(error.message).toBe("Přepis řeči selhal.");
        expect(error.cause).toBe(networkError);
    });

    it("throws the Czech error when the answer has no text", async () => {
        const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));
        const transcribe = createTranscriber({ TRANSCRIPTION_URL: "http://whisper:8000" }, fetchImpl)!;

        await expect(transcribe(audioPath)).rejects.toThrow("Přepis řeči selhal.");
    });
});
