export function buildPickPool<T extends { id: number }>(
    visible: T[],
    recentlyCookedIds: number[],
): { pool: T[]; skippedRecent: boolean } {
    const recentIds = new Set(recentlyCookedIds);
    const fresh = visible.filter((recipe) => !recentIds.has(recipe.id));
    if (fresh.length === 0) return { pool: visible, skippedRecent: false };
    return { pool: fresh, skippedRecent: fresh.length < visible.length };
}

export function pickRecipe<T extends { id: number }>(
    pool: T[],
    previousId: number | null,
    random: () => number = Math.random,
): T | undefined {
    const candidates = pool.length > 1 ? pool.filter((recipe) => recipe.id !== previousId) : pool;
    if (candidates.length === 0) return undefined;
    return candidates[Math.floor(random() * candidates.length)];
}
