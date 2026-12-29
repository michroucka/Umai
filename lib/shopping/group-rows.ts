import type { ShoppingRow } from "@/lib/shopping/merge-items";
import type { ShoppingItem, ShoppingListRecipe } from "@/lib/types";

export type GroupedShoppingRows = {
    own: ShoppingRow[];
    byRecipe: { recipe: ShoppingListRecipe; rows: ShoppingRow[] }[];
    /** Rows summed from more than one recipe, so they belong under none of them. */
    shared: ShoppingRow[];
};

export function groupShoppingRows(
    rows: ShoppingRow[],
    recipes: ShoppingListRecipe[],
    items: ShoppingItem[],
): GroupedShoppingRows {
    const recipeIdByItem = new Map(items.map((item) => [item.id, item.recipeId]));
    const recipeIdsOf = (row: ShoppingRow) => new Set(row.itemIds.map((itemId) => recipeIdByItem.get(itemId)));

    return {
        own: rows.filter((row) => recipeIdsOf(row).has(null)),
        byRecipe: recipes.map((recipe) => ({
            recipe,
            rows: rows.filter((row) => recipeIdsOf(row).size === 1 && recipeIdsOf(row).has(recipe.recipeId)),
        })),
        shared: rows.filter((row) => recipeIdsOf(row).size > 1),
    };
}
