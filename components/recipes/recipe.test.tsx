// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Recipe } from "@/components/recipes/recipe";
import { addRecipeToShopping } from "@/lib/actions/shopping";
import type { RecipeWithDetails, ShoppingEntry } from "@/lib/types";

vi.mock("@/lib/actions/delete-recipe", () => ({ deleteRecipe: vi.fn() }));
vi.mock("@/lib/actions/shopping", () => ({ addRecipeToShopping: vi.fn() }));

afterEach(cleanup);

const pancakes: RecipeWithDetails = {
    id: 1,
    name: "Palačinky",
    description: null,
    date: "2026-01-02T10:00:00.000Z",
    prepTime: 30,
    image: null,
    portions: 4,
    favorite: false,
    sourceUrl: null,
    needsReview: false,
    lastCookedAt: null,
    cookNotes: [],
    tags: [],
    ingredients: [
        { id: 1, recipeId: 1, name: "Mouka", amount: 500, amountMax: null, unit: "g", note: null },
        { id: 2, recipeId: 1, name: "Mléko", amount: 0.5, amountMax: null, unit: "l", note: "nebo {100 ml} smetany" },
        { id: 3, recipeId: 1, name: "Sůl", amount: null, amountMax: null, unit: "dle chuti", note: null },
    ],
    steps: [{ id: 1, recipeId: 1, stepOrder: 0, content: "Smíchej {500 g} mouky s mlékem." }],
};

function renderRecipe(recipe = pancakes, shoppingEntry: ShoppingEntry | null = null) {
    render(<Recipe recipe={recipe} shoppingEntry={shoppingEntry} />);
}

// The shown count sits in an <output> (role "status"), followed by the plural word, e.g. "5porcí".
function shownPortions() {
    return screen.getByRole("status").textContent ?? "";
}

function portionButtons() {
    return {
        fewer: screen.getByRole<HTMLButtonElement>("button", { name: "Ubrat porci" }),
        more: screen.getByRole<HTMLButtonElement>("button", { name: "Přidat porci" }),
    };
}

// Each ingredient row holds the scaled quantity first, then the name.
function ingredientQuantity(name: string) {
    return screen.getByText(name).closest("li")?.querySelector(":scope > :not([role=checkbox])")?.textContent;
}

function ingredientNote(text: string) {
    return screen.getByText((_, element) => element?.tagName === "P" && element.textContent === text);
}

describe("Recipe portions", () => {
    it("starts with the recipe's portions and its stored amounts", () => {
        renderRecipe();

        expect(shownPortions()).toBe("4porce");
        expect(ingredientQuantity("Mouka")).toBe("500 g");
        expect(ingredientQuantity("Mléko")).toBe("500 ml");
        expect(ingredientQuantity("Sůl")).toBe("dle chuti");
    });

    it("starts with the portions in the shopping list when the recipe is there", () => {
        renderRecipe(pancakes, { portions: 6, skippedIngredientIds: [] });

        expect(shownPortions()).toBe("6porcí");
        expect(ingredientQuantity("Mouka")).toBe("750 g");
        expect(screen.getByRole("button", { name: "V nákupu" })).toBeTruthy();
    });

    it("offers to add the recipe to the shopping list when it is not there", () => {
        renderRecipe();

        expect(screen.getByRole("button", { name: "Do nákupu" })).toBeTruthy();
    });

    it("scales ingredients, their notes and the steps when a portion is added", async () => {
        renderRecipe();

        await userEvent.setup().click(portionButtons().more);

        expect(shownPortions()).toBe("5porcí");
        expect(ingredientQuantity("Mouka")).toBe("625 g");
        expect(ingredientQuantity("Mléko")).toBe("625 ml");
        expect(ingredientNote("nebo 125 ml smetany")).toBeTruthy();
        expect(screen.getByText((_, element) => element?.textContent === "Smíchej 625 g mouky s mlékem.")).toBeTruthy();
    });

    it("scales the amounts down when a portion is removed", async () => {
        renderRecipe();

        await userEvent.setup().click(portionButtons().fewer);

        expect(shownPortions()).toBe("3porce");
        expect(ingredientQuantity("Mouka")).toBe("375 g");
    });

    it("uses the singular word for one portion", async () => {
        renderRecipe({ ...pancakes, portions: 2 });

        await userEvent.setup().click(portionButtons().fewer);

        expect(shownPortions()).toBe("1porce");
        expect(ingredientQuantity("Mouka")).toBe("250 g");
    });

    it("does not go below one portion", async () => {
        renderRecipe({ ...pancakes, portions: 1 });

        expect(portionButtons().fewer.disabled).toBe(true);
        expect(portionButtons().more.disabled).toBe(false);
    });

    it("does not go above 99 portions", async () => {
        renderRecipe({ ...pancakes, portions: 98 });

        await userEvent.setup().click(portionButtons().more);

        expect(shownPortions()).toBe("99porcí");
        expect(portionButtons().more.disabled).toBe(true);
    });
});

describe("Recipe shopping button", () => {
    it("leaves the ingredients ticked as prepared out of the shopping list", async () => {
        window.localStorage.clear();
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        renderRecipe();

        await userEvent.click(screen.getByRole("checkbox", { name: "Nachystáno: Mléko" }));
        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(1, 4, [2]);
        window.localStorage.clear();
    });
});
