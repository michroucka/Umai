import { readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { requestImportedRecipe } from "@/lib/import/claude-import";
import { fetchRecipeSource } from "@/lib/import/recipe-source";
import { downloadRecipeImage } from "@/lib/recipes/recipe-utils";
import { saveImportedRecipe } from "@/lib/recipes/save-imported-recipe";
import { listTagNames } from "@/lib/recipes/tags";
import { createMediaTools } from "@/lib/share/media-tools";
import {
    SHARE_DIR_PREFIX,
    processShareImport,
    type ShareImportDeps,
    type ShareImportResult,
} from "@/lib/share/process-share-import";
import {
    completeShareImport,
    failShareImport,
    findRecipeBySourceUrl,
    recoverInterruptedShareImports,
    takeNextShareImport,
    type ShareImport,
} from "@/lib/share/share-imports";
import { notifyShareResult } from "@/lib/share/share-notify";
import { alreadySavedPayload, failedPayload, savedPayload } from "@/lib/share/share-push-payloads";
import { createTranscriber } from "@/lib/share/transcribe";

const UNEXPECTED_FAILURE_MESSAGE = "Něco se pokazilo.";

const startedFlag = Symbol.for("umai.shareWorkerStarted");
const globalWithFlag = globalThis as typeof globalThis & { [startedFlag]?: boolean };

export async function runShareImportTick(deps: ShareImportDeps, notify: typeof notifyShareResult): Promise<boolean> {
    const job = await takeNextShareImport();
    if (!job) return false;

    // Another device may have shared the same URL, or a restart hit between saving and completing the job.
    const existingRecipe = await findRecipeBySourceUrl(job.sourceUrl);
    if (existingRecipe) {
        await completeShareImport(job.id, existingRecipe.id);
        await notify(job.deviceId, alreadySavedPayload(existingRecipe.id, existingRecipe.name));
        return true;
    }

    const result = await processSafely(job, deps);
    if (result.ok) {
        await completeShareImport(job.id, result.recipeId);
        await notify(job.deviceId, savedPayload(job.id, result.recipeId, result.recipeName));
    } else {
        await failShareImport(job.id, result.error);
        await notify(job.deviceId, failedPayload(job, result.error));
    }
    return true;
}

export async function recoverInterruptedShareImportsAndNotify(notify: typeof notifyShareResult): Promise<void> {
    const failedJobs = await recoverInterruptedShareImports();
    for (const job of failedJobs) {
        await notify(job.deviceId, failedPayload(job, job.error ?? UNEXPECTED_FAILURE_MESSAGE));
    }
}

// A restart during a video import leaves its temp folder behind; no job runs yet when this is called.
export async function removeLeftoverShareDirs(root = tmpdir()): Promise<void> {
    const names = await readdir(root);
    await Promise.all(
        names
            .filter((name) => name.startsWith(SHARE_DIR_PREFIX))
            .map((name) => rm(join(root, name), { recursive: true, force: true })),
    );
}

async function processSafely(job: ShareImport, deps: ShareImportDeps): Promise<ShareImportResult> {
    try {
        return await processShareImport(job, deps);
    } catch (error) {
        console.error(`Share import ${job.id} failed unexpectedly`, error);
        return { ok: false, error: UNEXPECTED_FAILURE_MESSAGE };
    }
}

export function startShareWorker(intervalMs = 3000): void {
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return;
    if (globalWithFlag[startedFlag]) return;
    globalWithFlag[startedFlag] = true;

    const deps: ShareImportDeps = {
        media: createMediaTools(),
        transcribe: createTranscriber(),
        requestRecipe: requestImportedRecipe,
        fetchSource: fetchRecipeSource,
        saveRecipe: saveImportedRecipe,
        downloadImage: downloadRecipeImage,
        listTags: listTagNames,
    };

    let tickRunning = false;
    const tick = async () => {
        if (tickRunning) return;
        tickRunning = true;
        try {
            // Jobs run back to back; the interval only matters when the queue is empty.
            while (await runShareImportTick(deps, notifyShareResult));
        } catch (error) {
            console.error("Share worker tick failed", error);
        } finally {
            tickRunning = false;
        }
    };

    removeLeftoverShareDirs()
        .catch((error) => console.error("Removing leftover share folders failed", error))
        .then(() => recoverInterruptedShareImportsAndNotify(notifyShareResult))
        .catch((error) => console.error("Recovering share imports failed", error))
        .finally(() => setInterval(tick, intervalMs).unref());
}
