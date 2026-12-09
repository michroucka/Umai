// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    addOwnShoppingItem,
    clearCheckedShoppingItems,
    removeRecipeFromShopping,
    setShoppingItemsChecked,
} from "@/lib/actions/shopping";
import { ShoppingList } from "@/components/shopping/shopping-list";
import type { ShoppingItem, ShoppingListRecipe } from "@/lib/types";

vi.mock("@/lib/actions/shopping", () => ({
    addOwnShoppingItem: vi.fn(),
    setShoppingItemsChecked: vi.fn(),
    removeRecipeFromShopping: vi.fn(),
    clearCheckedShoppingItems: vi.fn(),
}));

beforeEach(() => {
    vi.mocked(addOwnShoppingItem).mockReset();
    vi.mocked(setShoppingItemsChecked).mockReset();
    vi.mocked(removeRecipeFromShopping).mockReset();
    vi.mocked(clearCheckedShoppingItems).mockReset();
});

const settlePendingActions: (() => void)[] = [];

afterEach(() => {
    // React entangles all async transitions, so an unsettled action would keep the next test's optimistic state.
    settlePendingActions.splice(0).forEach((settle) => settle());
    cleanup();
    vi.restoreAllMocks();
});

const recipes: ShoppingListRecipe[] = [
    { recipeId: 1, name: "Bábovka", portions: 4 },
    { recipeId: 2, name: "Palačinky", portions: 2 },
];

function item(overrides: Partial<ShoppingItem> & Pick<ShoppingItem, "id" | "name">): ShoppingItem {
    return {
        recipeId: null,
        ingredientId: null,
        amount: null,
        amountMax: null,
        unit: null,
        checked: false,
        createdAt: "2026-12-07T10:00:00.000Z",
        ...overrides,
    };
}

const flourFromBoth = [
    item({ id: 10, recipeId: 1, ingredientId: 100, name: "Mouka", amount: 200, unit: "g" }),
    item({ id: 11, recipeId: 2, ingredientId: 200, name: "mouka", amount: 100, unit: "g" }),
];

function pendingAction() {
    return new Promise<void>((resolve) => settlePendingActions.push(resolve));
}

describe("ShoppingList", () => {
    it("renders a merged row with its quantity and recipe names", () => {
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        const row = screen.getByRole("checkbox", { name: /Mouka/ });
        expect(row.getAttribute("aria-checked")).toBe("false");
        expect(row.textContent).toContain("300 g");
        expect(row.textContent).toContain("Bábovka, Palačinky");
    });

    it("ticks every item of a merged row at once", async () => {
        vi.mocked(setShoppingItemsChecked).mockReturnValue(pendingAction());
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        await userEvent.click(screen.getByRole("checkbox", { name: /Mouka/ }));

        expect(setShoppingItemsChecked).toHaveBeenCalledWith([10, 11], true);
        expect(screen.getByRole("checkbox", { name: /Mouka/ }).getAttribute("aria-checked")).toBe("true");
    });

    it("unticks the row again when the action fails", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.mocked(setShoppingItemsChecked).mockRejectedValue(new Error("offline"));
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        await userEvent.click(screen.getByRole("checkbox", { name: /Mouka/ }));

        await waitFor(() =>
            expect(screen.getByRole("checkbox", { name: /Mouka/ }).getAttribute("aria-checked")).toBe("false"),
        );
        expect(console.error).toHaveBeenCalled();
    });

    it("adds an own item at once and clears the input", async () => {
        vi.mocked(addOwnShoppingItem).mockReturnValue(pendingAction());
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        const input = screen.getByRole("textbox", { name: "Přidat položku" });
        await userEvent.type(input, "Mléko{Enter}");

        expect(addOwnShoppingItem).toHaveBeenCalledWith("Mléko");
        expect(screen.getByRole("checkbox", { name: /Mléko/ })).toBeTruthy();
        expect((input as HTMLInputElement).value).toBe("");
    });

    it("ignores an empty own item", async () => {
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        await userEvent.type(screen.getByRole("textbox", { name: "Přidat položku" }), "   {Enter}");

        expect(addOwnShoppingItem).not.toHaveBeenCalled();
    });

    it("hides the clear button while nothing is ticked", () => {
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        expect(screen.queryByRole("button", { name: "Smazat odškrtnuté" })).toBeNull();
    });

    it("clears the ticked items", async () => {
        vi.mocked(clearCheckedShoppingItems).mockResolvedValue(undefined);
        const items = [...flourFromBoth, item({ id: 12, name: "Mléko", checked: true })];
        render(<ShoppingList recipes={recipes} items={items} />);

        await userEvent.click(screen.getByRole("button", { name: "Smazat odškrtnuté" }));

        expect(clearCheckedShoppingItems).toHaveBeenCalled();
    });

    it("lists the recipes with their portions and a link", () => {
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        expect(screen.getByRole("link", { name: "Bábovka" }).getAttribute("href")).toBe("/recipes/1");
        expect(screen.getByText("4 porce")).toBeTruthy();
        expect(screen.getByText("2 porce")).toBeTruthy();
    });

    it("removes a recipe from the list", async () => {
        vi.mocked(removeRecipeFromShopping).mockResolvedValue(undefined);
        render(<ShoppingList recipes={recipes} items={flourFromBoth} />);

        await userEvent.click(screen.getByRole("button", { name: "Odebrat Bábovka z nákupu" }));

        expect(removeRecipeFromShopping).toHaveBeenCalledWith(1);
    });

    it("shows the empty state without items and recipes", () => {
        render(<ShoppingList recipes={[]} items={[]} />);

        expect(screen.getByRole("heading", { name: "Seznam je prázdný" })).toBeTruthy();
        expect(screen.getByText("Přidej položku nahoře nebo recept tlačítkem Do nákupu v jeho detailu.")).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Recepty" })).toBeNull();
    });
});
