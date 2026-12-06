// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeForm } from "@/components/recipes/recipe-form";
import type { RecipeWithDetails } from "@/lib/types";

vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

const savedPancakes = {
    id: 7,
    name: "Palačinky",
    description: null,
    portions: 4,
    prepTime: 90,
    image: null,
    ingredients: [
        { id: 1, recipeId: 7, position: 0, name: "Mouka", amount: 500, unit: "g", note: null },
        { id: 2, recipeId: 7, position: 1, name: "Mléko", amount: 250, unit: "ml", note: null },
        { id: 3, recipeId: 7, position: 2, name: "Vejce", amount: 2, unit: "ks", note: null },
    ],
    steps: [{ id: 1, recipeId: 7, position: 0, content: "Smíchej mouku s mlékem." }],
    tags: [],
} as unknown as RecipeWithDetails;

afterEach(cleanup);

function renderEditForm() {
    const user = userEvent.setup();
    render(<RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />);
    return user;
}

function ingredientNames() {
    return Array.from(
        document.querySelectorAll<HTMLInputElement>('input[name^="ingredients."][name$=".name"]'),
        (input) => input.value,
    );
}

function button(name: string) {
    return screen.getByRole<HTMLButtonElement>("button", { name });
}

describe("RecipeIngredientsField", () => {
    it("names the move and delete buttons after the ingredient position", () => {
        renderEditForm();

        expect(button("Posunout ingredienci 2 nahoru").disabled).toBe(false);
        expect(button("Smazat ingredienci 2").disabled).toBe(false);
        expect(button("Posunout ingredienci 2 dolů").disabled).toBe(false);
    });

    it("disables moving the first ingredient up and the last filled one down", () => {
        renderEditForm();

        expect(button("Posunout ingredienci 1 nahoru").disabled).toBe(true);
        expect(button("Posunout ingredienci 3 dolů").disabled).toBe(true);
    });

    it("removes the ingredient whose delete button was clicked", async () => {
        const user = renderEditForm();

        await user.click(button("Smazat ingredienci 1"));

        await waitFor(() => expect(ingredientNames()).toEqual(["Mléko", "Vejce", ""]));
    });

    it("moves an ingredient up by swapping it with the one above", async () => {
        const user = renderEditForm();

        await user.click(button("Posunout ingredienci 2 nahoru"));

        await waitFor(() => expect(ingredientNames()).toEqual(["Mléko", "Mouka", "Vejce", ""]));
    });

    it("offers no enabled move or delete button on the trailing empty row", () => {
        renderEditForm();

        for (const name of ["Posunout ingredienci 4 nahoru", "Smazat ingredienci 4", "Posunout ingredienci 4 dolů"]) {
            const trailingRowButton = screen.queryByRole<HTMLButtonElement>("button", { name });
            if (trailingRowButton) expect(trailingRowButton.disabled).toBe(true);
        }
        expect(ingredientNames()).toEqual(["Mouka", "Mléko", "Vejce", ""]);
    });
});
