#!/usr/bin/env node
// Stands in for yt-dlp during the E2E tests (YTDLP_PATH in playwright.config.ts). The server runs it with a
// minimal environment, so it must work on its own: metadata for --dump-json, a small file for downloads.

import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);

if (args.includes("--dump-json")) {
    process.stdout.write(
        JSON.stringify({
            title: "Guacamole za minutu",
            description: "Guacamole recept",
            duration: 30,
            thumbnail: null,
        }),
    );
} else if (!args.includes("--skip-download")) {
    const template = args[args.indexOf("-o") + 1];
    writeFileSync(template.replace("%(ext)s", "mp4"), "fake video");
}
