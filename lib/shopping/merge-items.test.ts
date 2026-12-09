import { describe, expect, it } from "vitest";
import { mergeShoppingItems } from "@/lib/shopping/merge-items";
import type { ShoppingItem, ShoppingListRecipe } from "@/lib/types";

const recipes: ShoppingListRecipe[] = [
    { recipeId: 1, name: "Svíčková", portions: 4 },
    { recipeId: 2, name: "Bábovka", portions: 8 },
];

let nextId = 1;
function recipeItem(overrides: Partial<ShoppingItem>): ShoppingItem {
    return {
        id: nextId++,
        recipeId: 1,
        ingredientId: null,
        name: "Mouka",
        amount: null,
        amountMax: null,
        unit: "",
        checked: false,
        createdAt: "2026-12-07T10:00:00.000Z",
        ...overrides,
    } as ShoppingItem;
}

function ownItem(overrides: Partial<ShoppingItem>): ShoppingItem {
    return recipeItem({ recipeId: null, unit: null, ...overrides });
}

describe("mergeShoppingItems", () => {
    it("sums the same ingredient from two recipes", () => {
        const items = [
            recipeItem({ id: 1, name: "Mouka", amount: 200, unit: "g", recipeId: 1 }),
            recipeItem({ id: 2, name: "mouka", amount: 300, unit: "g", recipeId: 2 }),
        ];
        expect(mergeShoppingItems(items, recipes)).toEqual([
            {
                key: expect.any(String),
                itemIds: [1, 2],
                name: "Mouka",
                quantity: "500 g",
                recipeNames: ["Svíčková", "Bábovka"],
                checked: false,
            },
        ]);
    });

    it("lists recipe names in recipes order", () => {
        const items = [
            recipeItem({ id: 1, amount: 200, unit: "g", recipeId: 2 }),
            recipeItem({ id: 2, amount: 300, unit: "g", recipeId: 1 }),
        ];
        expect(mergeShoppingItems(items, recipes)[0].recipeNames).toEqual(["Svíčková", "Bábovka"]);
    });

    it("converts kg and l into the base unit before summing", () => {
        const sugar = [
            recipeItem({ id: 1, name: "Cukr", amount: 800, unit: "g" }),
            recipeItem({ id: 2, name: "cukr", amount: 0.4, unit: "kg" }),
        ];
        expect(mergeShoppingItems(sugar, recipes).map((row) => row.quantity)).toEqual(["1,2 kg"]);

        const milk = [
            recipeItem({ id: 3, name: "Mléko", amount: 500, unit: "ml" }),
            recipeItem({ id: 4, name: "Mléko", amount: 1, unit: "l" }),
        ];
        expect(mergeShoppingItems(milk, recipes).map((row) => row.quantity)).toEqual(["1,5 l"]);
    });

    it("keeps different units in separate rows", () => {
        const items = [
            recipeItem({ id: 1, name: "Mouka", amount: 2, unit: "lžíce" }),
            recipeItem({ id: 2, name: "Mouka", amount: 100, unit: "g" }),
        ];
        expect(mergeShoppingItems(items, recipes)).toHaveLength(2);
    });

    it("sums unit-less amounts", () => {
        const items = [
            recipeItem({ id: 1, name: "Vejce", amount: 3, unit: "" }),
            recipeItem({ id: 2, name: "vejce", amount: 2, unit: "" }),
        ];
        expect(mergeShoppingItems(items, recipes).map((row) => row.quantity)).toEqual(["5"]);
    });

    it("sums the lower and upper ends of ranges separately", () => {
        const rows = mergeShoppingItems(
            [
                recipeItem({ id: 1, name: "Vejce", amount: 2, amountMax: 3, unit: "ks", recipeId: 1 }),
                recipeItem({ id: 2, name: "Vejce", amount: 1, unit: "ks", recipeId: 2 }),
            ],
            recipes,
        );

        expect(rows.map((row) => row.quantity)).toEqual(["3–4 ks"]);
    });

    it("converts both ends of a range into the base unit", () => {
        const rows = mergeShoppingItems(
            [
                recipeItem({ id: 1, name: "Mouka", amount: 500, amountMax: 700, unit: "g" }),
                recipeItem({ id: 2, name: "Mouka", amount: 0.3, amountMax: 0.5, unit: "kg" }),
            ],
            recipes,
        );

        expect(rows.map((row) => row.quantity)).toEqual(["800 g–1,2 kg"]);
    });

    it("shows a single range item as its range", () => {
        const rows = mergeShoppingItems(
            [recipeItem({ id: 1, name: "Vejce", amount: 10, amountMax: 12, unit: "ks" })],
            recipes,
        );

        expect(rows.map((row) => row.quantity)).toEqual(["10–12 ks"]);
    });

    it("shows the unit text when no item has an amount", () => {
        const items = [
            recipeItem({ id: 1, name: "Sůl", amount: null, unit: "dle chuti", recipeId: 1 }),
            recipeItem({ id: 2, name: "Sůl", amount: null, unit: "dle chuti", recipeId: 2 }),
        ];
        const rows = mergeShoppingItems(items, recipes);
        expect(rows).toHaveLength(1);
        expect(rows[0].quantity).toBe("dle chuti");
    });

    it("keeps ticked and unticked items apart, ticked rows last", () => {
        const items = [
            recipeItem({ id: 1, amount: 200, unit: "g", checked: true }),
            recipeItem({ id: 2, amount: 300, unit: "g", checked: false }),
        ];
        const rows = mergeShoppingItems(items, recipes);
        expect(rows.map((row) => [row.quantity, row.checked])).toEqual([
            ["300 g", false],
            ["200 g", true],
        ]);
    });

    it("never merges own items", () => {
        const items = [
            ownItem({ id: 1, name: "Mléko" }),
            ownItem({ id: 2, name: "Mléko" }),
            recipeItem({ id: 3, name: "mléko", amount: 1, unit: "l" }),
        ];
        const rows = mergeShoppingItems(items, recipes);
        expect(rows).toHaveLength(3);
        expect(rows.slice(0, 2).map((row) => [row.quantity, row.recipeNames])).toEqual([
            [null, []],
            [null, []],
        ]);
        expect(new Set(rows.map((row) => row.key)).size).toBe(3);
    });

    it("orders by first item id, unticked before ticked", () => {
        const items = [
            recipeItem({ id: 5, name: "Máslo", amount: 1, unit: "ks", checked: true }),
            recipeItem({ id: 3, name: "Mouka", amount: 1, unit: "ks" }),
            recipeItem({ id: 1, name: "Cukr", amount: 1, unit: "ks", checked: true }),
            recipeItem({ id: 4, name: "Sůl", amount: 1, unit: "ks" }),
        ];
        expect(mergeShoppingItems(items, recipes).map((row) => row.name)).toEqual(["Mouka", "Sůl", "Cukr", "Máslo"]);
    });

    it("puts temporary negative ids after real ids, newest last", () => {
        const items = [
            ownItem({ id: -2, name: "Chleba" }),
            ownItem({ id: -1, name: "Pečivo" }),
            ownItem({ id: 7, name: "Mléko" }),
        ];
        expect(mergeShoppingItems(items, recipes).map((row) => row.name)).toEqual(["Mléko", "Pečivo", "Chleba"]);
    });
});
