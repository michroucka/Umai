export const PREP_CHECKS_TTL_MS = 12 * 60 * 60 * 1000;
const PREP_CHECKS_VERSION = 1;

// Checked by hand, not with zod, which would add about 20 KB gzip to the recipe detail for these few checks.
function parseStoredPrepChecks(value: unknown): { ingredientIds: number[]; updatedAt: number } | null {
    if (typeof value !== "object" || value === null) return null;
    const { version, ingredientIds, updatedAt } = value as Record<string, unknown>;
    if (version !== PREP_CHECKS_VERSION || typeof updatedAt !== "number") return null;
    if (!Array.isArray(ingredientIds) || !ingredientIds.every(Number.isSafeInteger)) return null;
    return { ingredientIds, updatedAt };
}

export function prepChecksKey(recipeId: number) {
    return `umai.prep-checks.${recipeId}`;
}

/** Reads the ticked ingredient ids. Missing, corrupt or expired data gives an empty list instead of an error. */
export function readPrepChecks(storage: Storage, recipeId: number, now: number): number[] {
    try {
        const raw = storage.getItem(prepChecksKey(recipeId));
        if (raw === null) return [];
        const stored = parseStoredPrepChecks(JSON.parse(raw));
        if (!stored || now - stored.updatedAt > PREP_CHECKS_TTL_MS) return [];
        return stored.ingredientIds;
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
