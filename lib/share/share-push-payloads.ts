import type { PushPayload } from "@/lib/push/send-push";

export function savedPayload(jobId: number, recipeId: number, recipeName: string): PushPayload {
    return {
        title: `Recept uložen: ${recipeName}`,
        body: "Klepni a zkontroluj ho.",
        url: `/recipes/${recipeId}`,
        tag: `share-${jobId}`,
    };
}

export function failedPayload(job: { id: number; url: string }, error: string): PushPayload {
    return {
        title: `Recept se nepodařilo uložit: ${error}`,
        body: job.url,
        url: "/settings/share",
        tag: `share-${job.id}`,
    };
}

export function alreadySavedPayload(recipeId: number, recipeName: string): PushPayload {
    return {
        title: `Už uloženo: ${recipeName}`,
        body: "",
        url: `/recipes/${recipeId}`,
        tag: `share-duplicate-${recipeId}`,
    };
}
