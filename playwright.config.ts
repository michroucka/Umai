import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// E2E_PORT helps locally when another dev server already has 3100.
const PORT = Number(process.env.E2E_PORT ?? 3100);
export const FAKE_ANTHROPIC_URL = "http://127.0.0.1:3190";
// Outside test-results: Playwright empties that folder after the server has already opened the database.
export const E2E_DATABASE_PATH = path.join(os.tmpdir(), "umai-e2e.db");

// The share import runs yt-dlp and ffmpeg and calls the transcription service; the fakes stand in for all three.
const SHARE_FAKES_ENV = [
    `YTDLP_PATH="${path.resolve("e2e/fake-yt-dlp.mjs")}"`,
    `FFMPEG_PATH="${path.resolve("e2e/fake-ffmpeg.mjs")}"`,
    `TRANSCRIPTION_URL=${FAKE_ANTHROPIC_URL}`,
].join(" ");

export default defineConfig({
    testDir: "e2e",
    fullyParallel: false,
    workers: 1,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
    use: {
        // localhost counts as a secure origin, so the browser keeps the always-`secure` device cookie over HTTP.
        baseURL: `http://localhost:${PORT}`,
        trace: "retain-on-failure",
    },
    // Umai is used on a phone.
    projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
    webServer: [
        {
            command: `node e2e/fake-anthropic-api.mjs ${new URL(FAKE_ANTHROPIC_URL).port}`,
            url: `${FAKE_ANTHROPIC_URL}/last-request`,
            reuseExistingServer: false,
        },
        {
            // CI builds in an earlier step; locally the build has to match the current code.
            command: [
                `rm -f ${E2E_DATABASE_PATH}*`,
                ...(process.env.CI ? [] : ["npm run build"]),
                // A dummy key and the fake API keep the import away from the real Anthropic API and any local .env key.
                `DATABASE_PATH=${E2E_DATABASE_PATH} ANTHROPIC_API_KEY=e2e ANTHROPIC_BASE_URL=${FAKE_ANTHROPIC_URL} ${SHARE_FAKES_ENV} npm run start -- -p ${PORT}`,
            ].join(" && "),
            url: `http://localhost:${PORT}/pair`,
            reuseExistingServer: false,
            timeout: 180_000,
        },
    ],
});
