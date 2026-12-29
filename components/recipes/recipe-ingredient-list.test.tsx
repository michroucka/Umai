// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeIngredientList } from "@/components/recipes/recipe-ingredient-list";
import type { Ingredient } from "@/lib/types";

afterEach(cleanup);

const oil: Ingredient = { id: 1, recipeId: 1, name: "Olej", amount: 2, amountMax: null, unit: "ml", note: null };
const sugar: Ingredient = { id: 2, recipeId: 1, name: "Cukr", amount: 100, amountMax: null, unit: "g", note: null };

function prepChecks(checkedIds: ReadonlySet<number>) {
    return { checkedIds, onToggle: vi.fn(), onClear: vi.fn() };
}

describe("RecipeIngredientList prep checks", () => {
    it("renders no check buttons without prepChecks", () => {
        render(<RecipeIngredientList ingredients={[oil, sugar]} portionsFactor={1} />);

        expect(screen.queryByRole("checkbox")).toBeNull();
    });

    it("shows and toggles a check", async () => {
        const checks = prepChecks(new Set([1]));
        render(<RecipeIngredientList ingredients={[oil, sugar]} portionsFactor={1} prepChecks={checks} />);

        expect(screen.getByRole("checkbox", { name: "Nachystáno: Olej" }).getAttribute("aria-checked")).toBe("true");

        await userEvent.click(screen.getByRole("checkbox", { name: "Nachystáno: Cukr" }));

        expect(checks.onToggle).toHaveBeenCalledWith(2);
    });

    it("keeps the spoon conversion next to the check", () => {
        const spoonOil = { ...oil, amount: 1, unit: "lžíce" };
        render(<RecipeIngredientList ingredients={[spoonOil]} portionsFactor={1} prepChecks={prepChecks(new Set())} />);

        expect(screen.getByRole("checkbox", { name: "Nachystáno: Olej" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "1 lžíce, převést" })).toBeTruthy();
    });

    it("lays the chopstick only over a checked ingredient", () => {
        render(
            <RecipeIngredientList
                ingredients={[oil, sugar]}
                portionsFactor={1}
                prepChecks={prepChecks(new Set([1]))}
            />,
        );

        const strikes = screen.getAllByRole("listitem").map((row) => row.querySelector("[data-done]"));
        expect(strikes.map((strike) => strike?.getAttribute("data-done"))).toEqual(["true", "false"]);
    });

    it("offers Odškrtnout vše only while something is checked", async () => {
        const { unmount } = render(
            <RecipeIngredientList ingredients={[oil, sugar]} portionsFactor={1} prepChecks={prepChecks(new Set())} />,
        );
        expect(screen.queryByRole("button", { name: "Odškrtnout vše" })).toBeNull();
        unmount();

        const checks = prepChecks(new Set([1]));
        render(<RecipeIngredientList ingredients={[oil, sugar]} portionsFactor={1} prepChecks={checks} />);

        await userEvent.click(screen.getByRole("button", { name: "Odškrtnout vše" }));

        expect(checks.onClear).toHaveBeenCalledTimes(1);
    });

    it("ignores checked ids of missing ingredients", () => {
        render(
            <RecipeIngredientList
                ingredients={[oil, sugar]}
                portionsFactor={1}
                prepChecks={prepChecks(new Set([99]))}
            />,
        );

        expect(screen.queryByRole("button", { name: "Odškrtnout vše" })).toBeNull();
        for (const checkbox of screen.getAllByRole("checkbox")) {
            expect(checkbox.getAttribute("aria-checked")).toBe("false");
        }
    });
});
