import { formatQuantity } from "@/lib/recipes/quantity";
import { tagKey } from "@/lib/recipes/tag-names";
import type { ShoppingItem, ShoppingListRecipe } from "@/lib/types";

export type ShoppingRow = {
    key: string;
    itemIds: number[];
    name: string;
    quantity: string | null;
    recipeNames: string[];
    checked: boolean;
};

type UnitGroup = { unitKey: string; displayUnit: string; toBase: number };

function unitGroup(unit: string): UnitGroup {
    const trimmed = unit.trim();
    const lowercase = trimmed.toLowerCase();
    switch (lowercase) {
        case "g":
            return { unitKey: "g", displayUnit: "g", toBase: 1 };
        case "kg":
            return { unitKey: "g", displayUnit: "g", toBase: 1000 };
        case "ml":
            return { unitKey: "ml", displayUnit: "ml", toBase: 1 };
        case "l":
            return { unitKey: "ml", displayUnit: "ml", toBase: 1000 };
        default:
            return { unitKey: lowercase, displayUnit: trimmed, toBase: 1 };
    }
}

function quantityOf(group: ShoppingItem[]): string {
    const { displayUnit } = unitGroup(group[0].unit ?? "");
    const amounts = group.flatMap((item) => (item.amount ? [item.amount * unitGroup(item.unit ?? "").toBase] : []));
    if (amounts.length === 0) return displayUnit;
    return formatQuantity(
        amounts.reduce((sum, amount) => sum + amount, 0),
        displayUnit,
    );
}

// Optimistic items carry negative temporary ids; they go after real ones so they do not jump on refresh.
function byDisplayOrder(a: ShoppingItem, b: ShoppingItem): number {
    if (a.id < 0 !== b.id < 0) return a.id < 0 ? 1 : -1;
    return Math.abs(a.id) - Math.abs(b.id);
}

export function mergeShoppingItems(items: ShoppingItem[], recipes: ShoppingListRecipe[]): ShoppingRow[] {
    const groups = new Map<string, ShoppingItem[]>();
    for (const item of [...items].sort(byDisplayOrder)) {
        const key =
            item.recipeId === null
                ? `own:${item.id}`
                : `${item.checked ? "checked" : "open"}:${tagKey(item.name)}:${unitGroup(item.unit ?? "").unitKey}`;
        groups.set(key, [...(groups.get(key) ?? []), item]);
    }

    const rows = [...groups].map(([key, group]): ShoppingRow => {
        const isOwn = group[0].recipeId === null;
        const recipeIds = new Set(group.map((item) => item.recipeId));
        return {
            key,
            itemIds: group.map((item) => item.id),
            name: group[0].name,
            quantity: isOwn ? null : quantityOf(group),
            recipeNames: recipes.filter((recipe) => recipeIds.has(recipe.recipeId)).map((recipe) => recipe.name),
            checked: group[0].checked,
        };
    });

    return [...rows.filter((row) => !row.checked), ...rows.filter((row) => row.checked)];
}
