#!/usr/bin/env node
// Stands in for ffmpeg during the E2E tests (FFMPEG_PATH in playwright.config.ts): writes the output file,
// which is the last argument. A frame must be a non-empty file, otherwise the import drops it.

import { writeFileSync } from "node:fs";

const TINY_JPEG = Buffer.from(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
    "base64",
);

const args = process.argv.slice(2);
const inputIndex = args.indexOf("-i");
if (inputIndex === -1 || inputIndex >= args.length - 2) {
    console.error("fake-ffmpeg: needs -i <input> and an output path");
    process.exit(1);
}
const outputPath = args[args.length - 1];
writeFileSync(outputPath, outputPath.endsWith(".jpg") ? TINY_JPEG : "fake audio");
