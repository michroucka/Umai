const czechCollator = new Intl.Collator("cs");

export const RECIPE_SORTS = ["name", "newest", "cooked"] as const;
export type RecipeSort = (typeof RECIPE_SORTS)[number];

export function isRecipeSort(value: unknown): value is RecipeSort {
    return RECIPE_SORTS.includes(value as RecipeSort);
}

export function sortRecipesByName<T extends { name: string }>(recipes: T[]) {
    return [...recipes].sort((a, b) => czechCollator.compare(a.name, b.name));
}

type SortableRecipe = { id: number; date: string | null };

/**
 * Expects the recipes already sorted by name (the server does that with Czech collation), so the browser
 * only compares plain strings and numbers and the stable sort keeps name order for ties.
 */
export function sortRecipes<T extends SortableRecipe>(
    nameSorted: T[],
    sort: RecipeSort,
    lastCookedAtById: Record<number, string>,
) {
    if (sort === "newest") {
        return [...nameSorted].sort((a, b) => compareDescNullsLast(a.date, b.date) || b.id - a.id);
    }
    if (sort === "cooked") {
        return [...nameSorted].sort((a, b) =>
            compareDescNullsLast(lastCookedAtById[a.id] ?? null, lastCookedAtById[b.id] ?? null),
        );
    }
    return nameSorted;
}

function compareDescNullsLast(a: string | null, b: string | null) {
    if (a === b) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a < b ? 1 : -1;
}
