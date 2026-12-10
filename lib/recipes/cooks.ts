import { desc, eq, gte, isNotNull, and, max } from "drizzle-orm";
import { db } from "@/db";
import { cooks } from "@/db/schema";
import { COOK_NOTE_MAX_LENGTH } from "@/lib/recipes/cook-note";

export { COOK_NOTE_MAX_LENGTH };

export const RECENT_COOK_DAYS = 7;

export type CookNote = { cookId: number; cookedAt: string; note: string };

export function insertCook(recipeId: number, cookedAt: Date = new Date()) {
    const row = db
        .insert(cooks)
        .values({ recipeId, cookedAt: cookedAt.toISOString() })
        .returning({ id: cooks.id })
        .get();
    return row.id;
}

export function normalizeCookNote(note: string) {
    const trimmed = note.trim();
    if (trimmed === "") {
        throw new Error("The note is empty.");
    }
    if (trimmed.length > COOK_NOTE_MAX_LENGTH) {
        throw new Error(`The note is longer than ${COOK_NOTE_MAX_LENGTH} characters.`);
    }
    return trimmed;
}

export function setCookNote(cookId: number, note: string | null) {
    const row = db
        .update(cooks)
        .set({ note })
        .where(eq(cooks.id, cookId))
        .returning({ recipeId: cooks.recipeId })
        .get();
    return row ?? null;
}

export async function listCookNotes(recipeId: number): Promise<CookNote[]> {
    const rows = await db
        .select({ cookId: cooks.id, cookedAt: cooks.cookedAt, note: cooks.note })
        .from(cooks)
        .where(and(eq(cooks.recipeId, recipeId), isNotNull(cooks.note)))
        .orderBy(desc(cooks.cookedAt), desc(cooks.id));
    return rows.map((row) => ({ ...row, note: row.note! }));
}

export async function listRecentCooks(limit = 6) {
    const lastCookedAt = max(cooks.cookedAt);
    const rows = await db
        .select({ recipeId: cooks.recipeId, lastCookedAt })
        .from(cooks)
        .groupBy(cooks.recipeId)
        .orderBy(desc(lastCookedAt))
        .limit(limit);
    return rows.map((row) => ({ recipeId: row.recipeId, lastCookedAt: row.lastCookedAt! }));
}

export async function getLastCookedAtByRecipe(): Promise<Record<number, string>> {
    const rows = await db
        .select({ recipeId: cooks.recipeId, lastCookedAt: max(cooks.cookedAt) })
        .from(cooks)
        .groupBy(cooks.recipeId);
    return Object.fromEntries(rows.map((row) => [row.recipeId, row.lastCookedAt!]));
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
