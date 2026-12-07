import { desc, eq, gte, max } from "drizzle-orm";
import { db } from "@/db";
import { cooks } from "@/db/schema";

export const RECENT_COOK_DAYS = 7;

export function insertCook(recipeId: number, cookedAt: Date = new Date()) {
    db.insert(cooks).values({ recipeId, cookedAt: cookedAt.toISOString() }).run();
}

export async function listRecentlyCookedRecipeIds(limit = 6) {
    const rows = await db
        .select({ recipeId: cooks.recipeId })
        .from(cooks)
        .groupBy(cooks.recipeId)
        .orderBy(desc(max(cooks.cookedAt)))
        .limit(limit);
    return rows.map((row) => row.recipeId);
}

export async function getLastCookedAt(recipeId: number) {
    const row = await db
        .select({ cookedAt: max(cooks.cookedAt) })
        .from(cooks)
        .where(eq(cooks.recipeId, recipeId))
        .get();
    return row?.cookedAt ?? null;
}

export async function listRecipeIdsCookedSince(since: Date) {
    const rows = await db
        .selectDistinct({ recipeId: cooks.recipeId })
        .from(cooks)
        .where(gte(cooks.cookedAt, since.toISOString()));
    return rows.map((row) => row.recipeId);
}
