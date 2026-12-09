import type { ShoppingEntry } from "@/lib/types";

export type ShoppingButtonState = "add" | "inList" | "update" | "allPrepared";

export function skippedIdsToSend(ingredientIds: readonly number[], preparedIds: ReadonlySet<number>): number[] {
    return ingredientIds.filter((id) => preparedIds.has(id)).sort((a, b) => a - b);
}

function sameIds(left: readonly number[], right: readonly number[]): boolean {
    return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function shoppingButtonState({
    portions,
    ingredientIds,
    preparedIds,
    shoppingEntry,
}: {
    portions: number;
    ingredientIds: readonly number[];
    preparedIds: ReadonlySet<number>;
    shoppingEntry: ShoppingEntry | null;
}): ShoppingButtonState {
    const skippedIds = skippedIdsToSend(ingredientIds, preparedIds);
    if (ingredientIds.length > 0 && skippedIds.length === ingredientIds.length) return "allPrepared";
    if (shoppingEntry === null) return "add";
    const unchanged =
        shoppingEntry.portions === portions &&
        sameIds(
            [...shoppingEntry.skippedIngredientIds].sort((a, b) => a - b),
            skippedIds,
        );
    return unchanged ? "inList" : "update";
}
