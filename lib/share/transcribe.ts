import { readFile } from "node:fs/promises";
import path from "node:path";
import { MediaToolError } from "./media-tools";

const DEFAULT_TRANSCRIPTION_MODEL = "deepdml/faster-whisper-large-v3-turbo-ct2";
const TRANSCRIPTION_TIMEOUT_MS = 10 * 60 * 1000;
const TRANSCRIPTION_FAILED_MESSAGE = "Přepis řeči selhal.";

export type Transcriber = (audioPath: string) => Promise<string>;

export function createTranscriber(
    env: Record<string, string | undefined> = process.env,
    fetchImpl: typeof fetch = fetch,
): Transcriber | null {
    const baseUrl = env.TRANSCRIPTION_URL?.replace(/\/+$/, "");
    if (!baseUrl) return null;
    const model = env.TRANSCRIPTION_MODEL || DEFAULT_TRANSCRIPTION_MODEL;

    return async (audioPath) => {
        try {
            const form = new FormData();
            form.append("file", new Blob([await readFile(audioPath)]), path.basename(audioPath));
            form.append("model", model);

            const response = await fetchImpl(`${baseUrl}/v1/audio/transcriptions`, {
                method: "POST",
                body: form,
                signal: AbortSignal.timeout(TRANSCRIPTION_TIMEOUT_MS),
            });
            if (!response.ok) throw new Error(`Transcription service answered ${response.status}`);

            const { text } = (await response.json()) as { text?: unknown };
            if (typeof text !== "string") throw new Error("Transcription answer has no text");
            return text.trim();
        } catch (error) {
            throw new MediaToolError(TRANSCRIPTION_FAILED_MESSAGE, { cause: error });
        }
    };
}
