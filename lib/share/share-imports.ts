import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { recipes, shareImports } from "@/db/schema";
import { normalizeSourceUrl } from "@/lib/share/shared-url";

export type ShareImport = typeof shareImports.$inferSelect;

type EnqueueResult =
    { kind: "queued" | "pending"; id: number } | { kind: "duplicate"; recipeId: number; recipeName: string };

const MAX_ATTEMPTS = 2;
const INTERRUPTED_MESSAGE = "Zpracování bylo přerušeno.";

export async function findRecipeBySourceUrl(sourceUrl: string): Promise<{ id: number; name: string } | null> {
    const [recipe] = await db
        .select({ id: recipes.id, name: recipes.name })
        .from(recipes)
        .where(eq(recipes.sourceUrl, sourceUrl))
        .limit(1);
    return recipe ?? null;
}

export async function enqueueShareImport(deviceId: number, url: URL): Promise<EnqueueResult> {
    const sourceUrl = normalizeSourceUrl(url);

    return db.transaction((tx) => {
        const existingRecipe = tx
            .select({ id: recipes.id, name: recipes.name })
            .from(recipes)
            .where(eq(recipes.sourceUrl, sourceUrl))
            .limit(1)
            .get();
        if (existingRecipe) {
            return { kind: "duplicate", recipeId: existingRecipe.id, recipeName: existingRecipe.name };
        }

        const unfinishedJob = tx
            .select({ id: shareImports.id })
            .from(shareImports)
            .where(
                and(
                    eq(shareImports.deviceId, deviceId),
                    eq(shareImports.sourceUrl, sourceUrl),
                    inArray(shareImports.status, ["queued", "processing"]),
                ),
            )
            .limit(1)
            .get();
        if (unfinishedJob) return { kind: "pending", id: unfinishedJob.id };

        const inserted = tx
            .insert(shareImports)
            .values({ deviceId, url: url.toString(), sourceUrl })
            .returning({ id: shareImports.id })
            .get();
        return { kind: "queued", id: inserted.id };
    });
}

export async function takeNextShareImport(): Promise<ShareImport | null> {
    return db.transaction((tx) => {
        const next = tx
            .select()
            .from(shareImports)
            .where(eq(shareImports.status, "queued"))
            .orderBy(shareImports.createdAt, shareImports.id)
            .limit(1)
            .get();
        if (!next) return null;

        return tx
            .update(shareImports)
            .set({ status: "processing", attempts: next.attempts + 1 })
            .where(eq(shareImports.id, next.id))
            .returning()
            .get();
    });
}

export async function completeShareImport(id: number, recipeId: number): Promise<void> {
    await db
        .update(shareImports)
        .set({ status: "done", recipeId, error: null, finishedAt: new Date() })
        .where(eq(shareImports.id, id));
}

export async function failShareImport(id: number, error: string): Promise<void> {
    await db
        .update(shareImports)
        .set({ status: "failed", error, finishedAt: new Date() })
        .where(eq(shareImports.id, id));
}

// Returns the jobs given up on, so their devices can be told.
export async function recoverInterruptedShareImports(): Promise<ShareImport[]> {
    return db.transaction((tx) => {
        tx.update(shareImports)
            .set({ status: "queued" })
            .where(and(eq(shareImports.status, "processing"), lt(shareImports.attempts, MAX_ATTEMPTS)))
            .run();
        return tx
            .update(shareImports)
            .set({ status: "failed", error: INTERRUPTED_MESSAGE, finishedAt: new Date() })
            .where(eq(shareImports.status, "processing"))
            .returning()
            .all();
    });
}

export async function listRecentShareImports(
    deviceId: number,
    limit = 10,
): Promise<(ShareImport & { recipeName: string | null })[]> {
    const rows = await db
        .select({ shareImport: shareImports, recipeName: recipes.name })
        .from(shareImports)
        .leftJoin(recipes, eq(recipes.id, shareImports.recipeId))
        .where(eq(shareImports.deviceId, deviceId))
        .orderBy(desc(shareImports.createdAt), desc(shareImports.id))
        .limit(limit);

    return rows.map((row) => ({ ...row.shareImport, recipeName: row.recipeName }));
}
