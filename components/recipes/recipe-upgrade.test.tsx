// @vitest-environment jsdom
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { applyRecipeUpgrade, proposeRecipeUpgrade, type ProposeResult } from "@/lib/actions/upgrade-recipe";
import { RecipeUpgrade } from "@/components/recipes/recipe-upgrade";
import type { UpgradeProposal, UpgradeRecipe } from "@/lib/recipes/recipe-upgrade";

vi.mock("@/lib/actions/upgrade-recipe", () => ({ proposeRecipeUpgrade: vi.fn(), applyRecipeUpgrade: vi.fn() }));

const proposeMock = vi.mocked(proposeRecipeUpgrade);
const applyMock = vi.mocked(applyRecipeUpgrade);

const recipe: UpgradeRecipe = {
    name: "Bábovka",
    ingredients: [
        { id: 11, name: "Cukr", amount: 150, amountMax: null, unit: "g", note: null },
        { id: 12, name: "Máslo", amount: 200, amountMax: null, unit: "g", note: "změklé" },
    ],
    steps: [
        { id: 21, content: "Máslo utřete s cukrem do pěny." },
        { id: 22, content: "Pečte 40 minut." },
    ],
};

const unchangedProposal: UpgradeProposal = {
    steps: recipe.steps.map(({ id, content }) => ({ id, content })),
    ingredientNotes: recipe.ingredients.map(({ id, note }) => ({ id, note })),
};

const changedProposal: UpgradeProposal = {
    steps: [
        { id: 21, content: "Máslo utřete s {150 g} cukru do pěny." },
        { id: 22, content: "Pečte 40 minut." },
    ],
    ingredientNotes: [
        { id: 11, note: "{100 g} do těsta, zbytek na posypání" },
        { id: 12, note: "změklé" },
    ],
};

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => (resolve = done));
    return { promise, resolve };
}

const noteField = () => screen.getByLabelText<HTMLTextAreaElement>("Poznámky pro AI");
const refineButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Doladit" });
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Uložit" });

beforeEach(() => {
    proposeMock.mockReset().mockResolvedValue({ ok: true, proposal: changedProposal });
    applyMock.mockReset().mockResolvedValue({ error: "Recept se mezitím změnil, načti vylepšení znovu." });
});

afterEach(cleanup);

describe("RecipeUpgrade", () => {
    it("requests the first proposal once even in strict mode", async () => {
        render(
            <StrictMode>
                <RecipeUpgrade recipeId={7} recipe={recipe} />
            </StrictMode>,
        );
        expect(await screen.findByText("Změněné kroky: 1/2")).toBeTruthy();
        expect(proposeMock).toHaveBeenCalledExactlyOnceWith(7);
    });

    it("shows the waiting state while the first proposal loads", async () => {
        const pending = deferred<ProposeResult>();
        proposeMock.mockReturnValue(pending.promise);
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        expect(screen.getByText("AI upravuje recept…")).toBeTruthy();
        pending.resolve({ ok: true, proposal: changedProposal });
        expect(await screen.findByText("Změněné kroky: 1/2")).toBeTruthy();
        expect(screen.queryByText("AI upravuje recept…")).toBeNull();
    });

    it("shows the diff of a changed step and marks the unchanged one", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        const firstStep = await screen.findByRole("region", { name: "Krok 1" });
        expect(firstStep.querySelector("del")?.textContent).toContain("cukrem");
        expect(firstStep.querySelector("ins")?.textContent).toContain("{150 g} cukru");
        const secondStep = screen.getByRole("region", { name: "Krok 2" });
        expect(secondStep.textContent).toContain("Beze změny");
        expect(secondStep.textContent).not.toContain("Pečte");
    });

    it("lists only the ingredient notes that changed", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        const notes = await screen.findByRole("region", { name: "Poznámky u surovin" });
        expect(notes.textContent).toContain("Cukr");
        expect(notes.querySelector("ins")?.textContent).toContain("{100 g} do těsta");
        expect(notes.textContent).not.toContain("Máslo");
    });

    it("hides the notes section when no note changed", async () => {
        proposeMock.mockResolvedValue({
            ok: true,
            proposal: { ...changedProposal, ingredientNotes: unchangedProposal.ingredientNotes },
        });
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        await screen.findByText("Změněné kroky: 1/2");
        expect(screen.queryByText("Poznámky u surovin")).toBeNull();
    });

    it("says nothing was found and disables saving when nothing changed", async () => {
        proposeMock.mockResolvedValue({ ok: true, proposal: unchangedProposal });
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        expect(await screen.findByText("AI nenašla nic k doplnění.")).toBeTruthy();
        expect(saveButton().disabled).toBe(true);
    });

    it("renders a recipe without steps and ingredients", async () => {
        proposeMock.mockResolvedValue({ ok: true, proposal: { steps: [], ingredientNotes: [] } });
        render(<RecipeUpgrade recipeId={7} recipe={{ name: "Prázdný", ingredients: [], steps: [] }} />);
        expect(await screen.findByText("AI nenašla nic k doplnění.")).toBeTruthy();
        expect(saveButton().disabled).toBe(true);
    });

    it("enables refining only for a note with text", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        await screen.findByText("Změněné kroky: 1/2");
        expect(refineButton().disabled).toBe(true);
        await userEvent.type(noteField(), " ");
        expect(refineButton().disabled).toBe(true);
        await userEvent.type(noteField(), "máslo je na formu");
        expect(refineButton().disabled).toBe(false);
    });

    it("refines with the current proposal and the note, then clears the note", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        await screen.findByText("Změněné kroky: 1/2");
        proposeMock.mockResolvedValue({ ok: true, proposal: unchangedProposal });
        await userEvent.type(noteField(), "nic neměň");
        await userEvent.click(refineButton());
        expect(proposeMock).toHaveBeenLastCalledWith(7, { proposal: changedProposal, note: "nic neměň" });
        expect(await screen.findByText("AI nenašla nic k doplnění.")).toBeTruthy();
        expect(noteField().value).toBe("");
    });

    it("keeps the proposal visible and blocks both buttons while refining", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        await screen.findByText("Změněné kroky: 1/2");
        const pending = deferred<ProposeResult>();
        proposeMock.mockReturnValue(pending.promise);
        await userEvent.type(noteField(), "víc soli");
        await userEvent.click(refineButton());
        expect(refineButton().disabled).toBe(true);
        expect(saveButton().disabled).toBe(true);
        expect(screen.getByText("Změněné kroky: 1/2")).toBeTruthy();
        await userEvent.click(refineButton());
        expect(proposeMock).toHaveBeenCalledTimes(2);
        pending.resolve({ ok: true, proposal: changedProposal });
        expect(await screen.findByText("Změněné kroky: 1/2")).toBeTruthy();
    });

    it("keeps the note and shows the error when refining fails", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        await screen.findByText("Změněné kroky: 1/2");
        proposeMock.mockResolvedValue({ ok: false, error: "AI vrátila neplatný návrh, zkus to znovu." });
        await userEvent.type(noteField(), "víc soli");
        await userEvent.click(refineButton());
        expect(await screen.findByText("AI vrátila neplatný návrh, zkus to znovu.")).toBeTruthy();
        expect(noteField().value).toBe("víc soli");
        expect(screen.getByText("Změněné kroky: 1/2")).toBeTruthy();
    });

    it("offers a retry when the first request fails", async () => {
        proposeMock.mockResolvedValueOnce({ ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." });
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        expect(await screen.findByText("Chybí ANTHROPIC_API_KEY v .env.")).toBeTruthy();
        await userEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }));
        expect(await screen.findByText("Změněné kroky: 1/2")).toBeTruthy();
        expect(proposeMock).toHaveBeenCalledTimes(2);
    });

    it("saves the proposal and shows the returned error", async () => {
        render(<RecipeUpgrade recipeId={7} recipe={recipe} />);
        await screen.findByText("Změněné kroky: 1/2");
        await userEvent.click(saveButton());
        expect(applyMock).toHaveBeenCalledExactlyOnceWith(7, changedProposal);
        expect(await screen.findByText("Recept se mezitím změnil, načti vylepšení znovu.")).toBeTruthy();
    });
});
