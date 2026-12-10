// Shrinks the photos saved before the app shrank them on upload (lib/recipes/shrink-image.ts):
//
//   docker compose exec umai node scripts/shrink-uploads.mjs           # only lists what would change
//   docker compose exec umai node scripts/shrink-uploads.mjs --apply   # rewrites the files
//
// Each file keeps its name and format, so the database and the photo names in backups stay valid.
// A file is rewritten only when the result is smaller. Plain JavaScript on purpose: the production
// image is a Next.js standalone build without TypeScript or the @/ aliases.

import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

// Same as MAX_IMAGE_SIDE in lib/recipes/shrink-image.ts.
const MAX_IMAGE_SIDE = 1600;
const QUALITY = 80;
const SHRINKABLE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const USAGE = "Použití: node scripts/shrink-uploads.mjs [--apply]";

/**
 * @param {string[]} args command line arguments without the node binary and the script path
 * @returns {{ apply: boolean }}
 */
export function parseOptions(args) {
    const unknown = args.filter((arg) => arg !== "--apply");
    if (unknown.length > 0) {
        throw new Error(`Neznámý argument: ${unknown.join(" ")}\n${USAGE}`);
    }
    return { apply: args.includes("--apply") };
}

/**
 * @param {Buffer} input
 * @param {string} extension lower case, with the dot
 * @returns {Promise<Buffer>}
 */
async function shrinkKeepingFormat(input, extension) {
    const image = sharp(input)
        .rotate()
        .resize({ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, fit: "inside", withoutEnlargement: true });
    if (extension === ".png") return image.png({ compressionLevel: 9 }).toBuffer();
    if (extension === ".webp") return image.webp({ quality: QUALITY }).toBuffer();
    return image.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer();
}

/**
 * @param {string} uploadsDir
 * @param {{ apply: boolean }} options
 * @returns {Promise<{ file: string, before: number, after: number | null, error?: string }[]>}
 *   one entry per photo; `after` is null when the photo stays as it is
 */
export async function shrinkUploads(uploadsDir, { apply }) {
    const results = [];
    const entries = await readdir(uploadsDir, { withFileTypes: true });

    for (const entry of entries) {
        const extension = path.extname(entry.name).toLowerCase();
        if (!entry.isFile() || !SHRINKABLE_EXTENSIONS.has(extension)) continue;

        const filePath = path.join(uploadsDir, entry.name);
        const original = await readFile(filePath);
        try {
            const shrunk = await shrinkKeepingFormat(original, extension);
            if (shrunk.length >= original.length) {
                results.push({ file: entry.name, before: original.length, after: null });
                continue;
            }
            if (apply) {
                // Written next to it and renamed, so a crash never leaves a half-written photo.
                const temporaryPath = `${filePath}.shrinking`;
                await writeFile(temporaryPath, shrunk);
                await rename(temporaryPath, filePath);
            }
            results.push({ file: entry.name, before: original.length, after: shrunk.length });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            results.push({ file: entry.name, before: original.length, after: null, error: message });
        }
    }
    return results;
}

/** @param {number} bytes */
function formatSize(bytes) {
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function main() {
    const { apply } = parseOptions(process.argv.slice(2));
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    const results = await shrinkUploads(uploadsDir, { apply });

    let saved = 0;
    for (const result of results) {
        if (result.error) {
            console.log(`${result.file}: přeskočeno, nejde přečíst (${result.error})`);
        } else if (result.after === null) {
            console.log(`${result.file}: už je malá (${formatSize(result.before)})`);
        } else {
            saved += result.before - result.after;
            console.log(`${result.file}: ${formatSize(result.before)} -> ${formatSize(result.after)}`);
        }
    }
    console.log(
        apply
            ? `Hotovo, ušetřeno ${formatSize(saved)}.`
            : `Ušetřilo by se ${formatSize(saved)}. Nic se nezměnilo, fotky přepíše až --apply.`,
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
    });
}
