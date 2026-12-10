// zod/mini keeps the recipe detail bundle small; the full zod is only needed by the forms.
import * as z from "zod/mini";

export const PREP_CHECKS_TTL_MS = 12 * 60 * 60 * 1000;
const PREP_CHECKS_VERSION = 1;

const storedPrepChecksSchema = z.object({
    version: z.literal(PREP_CHECKS_VERSION),
    ingredientIds: z.array(z.int()),
    updatedAt: z.number(),
});

export function prepChecksKey(recipeId: number) {
    return `umai.prep-checks.${recipeId}`;
}

/** Reads the ticked ingredient ids. Missing, corrupt or expired data gives an empty list instead of an error. */
export function readPrepChecks(storage: Storage, recipeId: number, now: number): number[] {
    try {
        const raw = storage.getItem(prepChecksKey(recipeId));
        if (raw === null) return [];
        const parsed = storedPrepChecksSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) return [];
        if (now - parsed.data.updatedAt > PREP_CHECKS_TTL_MS) return [];
        return parsed.data.ingredientIds;
    } catch {
        return [];
    }
}

export function writePrepChecks(storage: Storage, recipeId: number, ingredientIds: number[], now: number) {
    try {
        if (ingredientIds.length === 0) {
            storage.removeItem(prepChecksKey(recipeId));
            return;
        }
        storage.setItem(
            prepChecksKey(recipeId),
            JSON.stringify({ version: PREP_CHECKS_VERSION, ingredientIds, updatedAt: now }),
        );
    } catch {
        // Private mode or a full quota: the ticks still work, they only will not survive a reload.
    }
}

export function clearPrepChecks(storage: Storage, recipeId: number) {
    try {
        storage.removeItem(prepChecksKey(recipeId));
    } catch {
        // Nothing to clean up when storage is unavailable.
    }
}
