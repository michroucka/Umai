// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Recipe } from "@/components/recipes/recipe";
import type { RecipeWithDetails } from "@/lib/types";

vi.mock("@/lib/actions/delete-recipe", () => ({ deleteRecipe: vi.fn() }));

afterEach(cleanup);

const pancakes: RecipeWithDetails = {
    id: 1,
    name: "Palačinky",
    description: null,
    date: "2026-01-02T10:00:00.000Z",
    prepTime: 30,
    image: null,
    portions: 4,
    ingredients: [
        { id: 1, recipeId: 1, name: "Mouka", amount: 500, unit: "g", note: null },
        { id: 2, recipeId: 1, name: "Mléko", amount: 0.5, unit: "l", note: "nebo {100 ml} smetany" },
        { id: 3, recipeId: 1, name: "Sůl", amount: null, unit: "dle chuti", note: null },
    ],
    steps: [{ id: 1, recipeId: 1, stepOrder: 0, content: "Smíchej {500 g} mouky s mlékem." }],
};

function renderRecipe(recipe = pancakes) {
    render(<Recipe recipe={recipe} />);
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

function ingredientLine(name: string) {
    return screen.getByText(name).closest("label")?.textContent?.replace(/\s+/g, " ").trim();
}

function ingredientNote(text: string) {
    return screen.getByText((_, element) => element?.tagName === "P" && element.textContent === text);
}

describe("Recipe portions", () => {
    it("starts with the recipe's portions and its stored amounts", () => {
        renderRecipe();

        expect(shownPortions()).toBe("4porce");
        expect(ingredientLine("Mouka")).toBe("Mouka • 500 g");
        expect(ingredientLine("Mléko")).toBe("Mléko • 0,5 l");
        expect(ingredientLine("Sůl")).toBe("Sůl • dle chuti");
    });

    it("scales ingredients, their notes and the steps when a portion is added", async () => {
        renderRecipe();

        await userEvent.setup().click(portionButtons().more);

        expect(shownPortions()).toBe("5porcí");
        expect(ingredientLine("Mouka")).toBe("Mouka • 625 g");
        expect(ingredientLine("Mléko")).toBe("Mléko • 0,63 l");
        expect(ingredientNote("nebo 125 ml smetany")).toBeTruthy();
        expect(screen.getByText("625 g").closest("span.whitespace-pre-wrap")?.textContent).toBe(
            "Smíchej 625 g mouky s mlékem.",
        );
    });

    it("scales the amounts down when a portion is removed", async () => {
        renderRecipe();

        await userEvent.setup().click(portionButtons().fewer);

        expect(shownPortions()).toBe("3porce");
        expect(ingredientLine("Mouka")).toBe("Mouka • 375 g");
    });

    it("uses the singular word for one portion", async () => {
        renderRecipe({ ...pancakes, portions: 2 });

        await userEvent.setup().click(portionButtons().fewer);

        expect(shownPortions()).toBe("1porce");
        expect(ingredientLine("Mouka")).toBe("Mouka • 250 g");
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
