import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { requestImportedRecipe } from "@/lib/import/claude-import";
import { fetchRecipeSource } from "@/lib/import/recipe-source";
import { downloadRecipeImage } from "@/lib/recipes/recipe-utils";
import { saveImportedRecipe } from "@/lib/recipes/save-imported-recipe";
import { listTagNames } from "@/lib/recipes/tags";
import { createMediaTools } from "@/lib/share/media-tools";
import { processShareImport, type ShareImportDeps, type ShareImportResult } from "@/lib/share/process-share-import";
import {
    completeShareImport,
    failShareImport,
    recoverInterruptedShareImports,
    takeNextShareImport,
    type ShareImport,
} from "@/lib/share/share-imports";
import { notifyShareResult } from "@/lib/share/share-notify";
import { createTranscriber } from "@/lib/share/transcribe";

const UNEXPECTED_FAILURE_MESSAGE = "Něco se pokazilo.";

const startedFlag = Symbol.for("umai.shareWorkerStarted");
const globalWithFlag = globalThis as typeof globalThis & { [startedFlag]?: boolean };

export async function runShareImportTick(deps: ShareImportDeps, notify: typeof notifyShareResult): Promise<boolean> {
    const job = await takeNextShareImport();
    if (!job) return false;

    const result = await processSafely(job, deps);
    if (result.ok) {
        await completeShareImport(job.id, result.recipeId);
        await notify(job.deviceId, {
            title: `Recept uložen: ${result.recipeName}`,
            body: "Klepni a zkontroluj ho.",
            url: `/recipes/${result.recipeId}`,
            tag: `share-${job.id}`,
        });
    } else {
        await failShareImport(job.id, result.error);
        await notify(job.deviceId, {
            title: `Recept se nepodařilo uložit: ${result.error}`,
            body: job.url,
            url: "/settings/share",
            tag: `share-${job.id}`,
        });
    }
    return true;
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

    recoverInterruptedShareImports()
        .catch((error) => console.error("Recovering share imports failed", error))
        .finally(() => setInterval(tick, intervalMs).unref());
}
