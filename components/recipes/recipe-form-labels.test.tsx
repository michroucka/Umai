// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { RecipeForm } from "@/components/recipes/recipe-form";
import type { RecipeWithDetails } from "@/lib/types";

vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

const savedPancakes = {
    id: 7,
    name: "Palačinky",
    portions: 4,
    prepTime: 90,
    image: null,
    ingredients: [
        { id: 1, recipeId: 7, position: 0, name: "Mouka", amount: 500, unit: "g", note: "hladká" },
        { id: 2, recipeId: 7, position: 1, name: "Mléko", amount: 250, unit: "ml", note: null },
    ],
    steps: [
        { id: 1, recipeId: 7, position: 0, content: "Smíchej mouku s mlékem." },
        { id: 2, recipeId: 7, position: 1, content: "Peč dozlatova." },
    ],
    tags: [],
} as unknown as RecipeWithDetails;

afterEach(cleanup);

function values(elements: HTMLElement[]) {
    return elements.map((element) => (element as HTMLInputElement | HTMLTextAreaElement).value);
}

describe("RecipeForm label linkage", () => {
    it("links each ingredient name label to its own input", () => {
        render(<RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />);

        expect(values(screen.getAllByLabelText("Název"))).toEqual(["Mouka", "Mléko"]);
        expect(values(screen.getAllByLabelText("Nová ingredience"))).toEqual([""]);
    });

    it("links each amount label to its amount input", () => {
        render(<RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />);

        expect(values(screen.getAllByLabelText("Množství"))).toEqual(["500", "250", ""]);
    });

    it("links each note label to its note input", () => {
        render(<RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />);

        expect(values(screen.getAllByLabelText("Poznámka"))).toEqual(["hladká", "", ""]);
    });

    it("links each step number to its step text", () => {
        render(<RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />);

        expect(values([screen.getByLabelText("1")])).toEqual(["Smíchej mouku s mlékem."]);
        expect(values([screen.getByLabelText("2")])).toEqual(["Peč dozlatova."]);
    });

    it("keeps the ids unique when two forms are on one page", () => {
        render(
            <>
                <RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />
                <RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />
            </>,
        );

        const rowInputs = document.querySelectorAll('[name^="ingredients."], [name^="steps."]');
        const ids = Array.from(rowInputs, (element) => element.id).filter(Boolean);
        expect(ids.length).toBeGreaterThan(0);
        expect(new Set(ids).size).toBe(ids.length);

        const tagsLabelIds = screen.getAllByText("Štítky").map((label) => label.id);
        expect(tagsLabelIds).toHaveLength(2);
        expect(new Set(tagsLabelIds).size).toBe(2);
    });

    it("renders the same row ids every time, so the server HTML hydrates without a mismatch", () => {
        const rowIdsOfOneRender = () => {
            const container = document.createElement("div");
            container.innerHTML = renderToString(<RecipeForm defaultRecipe={savedPancakes} existingTags={[]} />);
            const rowInputs = container.querySelectorAll('[name^="ingredients."], [name^="steps."]');
            return Array.from(rowInputs, (element) => element.id).filter(Boolean);
        };

        const firstIds = rowIdsOfOneRender();
        expect(firstIds.length).toBeGreaterThan(0);
        expect(rowIdsOfOneRender()).toEqual(firstIds);
    });
});
