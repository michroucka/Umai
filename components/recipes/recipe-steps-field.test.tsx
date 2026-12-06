// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeForm } from "@/components/recipes/recipe-form";

vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

afterEach(cleanup);

function renderNewForm() {
    const user = userEvent.setup();
    render(<RecipeForm defaultRecipe={null} importedRecipe={null} onCancel={() => {}} existingTags={[]} />);
    return user;
}

function stepTextareas() {
    return Array.from(document.querySelectorAll<HTMLTextAreaElement>('textarea[name^="steps."]'));
}

function stepNumbers() {
    return Array.from(document.querySelectorAll("label"), (label) => label.textContent).filter((text) =>
        /^\d+$/.test(text ?? ""),
    );
}

describe("RecipeStepsField", () => {
    it("adds a step with the Přidat krok button", async () => {
        const user = renderNewForm();
        expect(stepTextareas()).toHaveLength(1);

        await user.click(screen.getByRole("button", { name: "Přidat krok" }));

        expect(stepTextareas()).toHaveLength(2);
    });

    it("numbers the steps 1, 2", async () => {
        const user = renderNewForm();

        await user.click(screen.getByRole("button", { name: "Přidat krok" }));

        expect(stepNumbers()).toEqual(["1", "2"]);
    });

    it("deletes the first step with the Smazat krok 1 button", async () => {
        const user = renderNewForm();
        await user.type(stepTextareas()[0], "Nakrájej cibuli.");
        await user.click(screen.getByRole("button", { name: "Přidat krok" }));
        await user.type(stepTextareas()[1], "Osmahni ji.");

        await user.click(screen.getByRole("button", { name: "Smazat krok 1" }));

        await waitFor(() => expect(stepTextareas()).toHaveLength(1));
        expect(stepTextareas()[0].value).toBe("Osmahni ji.");
        expect(screen.getByRole("button", { name: "Smazat krok 1" })).toBeDefined();
    });

    it("disables deleting the only step", () => {
        renderNewForm();

        expect(screen.getByRole("button", { name: "Smazat krok 1" })).toHaveProperty("disabled", true);
    });
});
