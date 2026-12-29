import { describe, expect, it } from "vitest";
import { groupShoppingRows } from "@/lib/shopping/group-rows";
import { mergeShoppingItems } from "@/lib/shopping/merge-items";
import type { ShoppingItem, ShoppingListRecipe } from "@/lib/types";

const recipes: ShoppingListRecipe[] = [
    { recipeId: 1, name: "Bábovka", portions: 4 },
    { recipeId: 2, name: "Palačinky", portions: 2 },
];

function item(id: number, name: string, recipeId: number | null): ShoppingItem {
    return {
        id,
        name,
        recipeId,
        ingredientId: null,
        amount: recipeId === null ? null : 100,
        amountMax: null,
        unit: recipeId === null ? null : "g",
        checked: false,
        createdAt: "2026-12-07T10:00:00.000Z",
    };
}

function namesByGroup(items: ShoppingItem[]) {
    const groups = groupShoppingRows(mergeShoppingItems(items, recipes), recipes, items);
    return {
        own: groups.own.map((row) => row.name),
        byRecipe: groups.byRecipe.map(({ recipe, rows }) => [recipe.name, rows.map((row) => row.name)]),
        shared: groups.shared.map((row) => row.name),
    };
}

describe("groupShoppingRows", () => {
    it("puts each row under its recipe, own items and shared rows aside", () => {
        const items = [
            item(1, "Mouka", 1),
            item(2, "Mouka", 2),
            item(3, "Cukr", 1),
            item(4, "Mléko", 2),
            item(5, "Pečivo", null),
        ];

        expect(namesByGroup(items)).toEqual({
            own: ["Pečivo"],
            byRecipe: [
                ["Bábovka", ["Cukr"]],
                ["Palačinky", ["Mléko"]],
            ],
            shared: ["Mouka"],
        });
    });

    it("keeps a recipe whose rows are all shared", () => {
        expect(namesByGroup([item(1, "Mouka", 1), item(2, "Mouka", 2)])).toEqual({
            own: [],
            byRecipe: [
                ["Bábovka", []],
                ["Palačinky", []],
            ],
            shared: ["Mouka"],
        });
    });
});
