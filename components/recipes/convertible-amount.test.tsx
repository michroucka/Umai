// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConvertibleAmount } from "@/components/recipes/convertible-amount";
import { ScalableText, textAfterAmount } from "@/components/recipes/scalable-text";
import { RecipeIngredientList } from "@/components/recipes/recipe-ingredient-list";
import { CookIngredientChecklist } from "@/components/recipes/cook-ingredient-checklist";
import { CookStepIngredients } from "@/components/recipes/cook-step-ingredients";
import { CookStepText } from "@/components/recipes/cook-step-text";
import { TimersProvider } from "@/components/timers/timers-provider";
import { parseScalable } from "@/lib/utils";
import type { Ingredient } from "@/lib/types";

afterEach(cleanup);

const oil: Ingredient = { id: 1, recipeId: 1, name: "Olej", amount: 1, amountMax: null, unit: "lžíce", note: null };

describe("ConvertibleAmount", () => {
    it("opens the conversion of a spoon amount", async () => {
        render(<ConvertibleAmount amount={2} unit="lžíce" ingredientText="Hladká mouka" />);

        await userEvent.click(screen.getByRole("button", { name: "2 lžíce, převést" }));

        expect(await screen.findByText("2 lžíce ≈ 20 g · 30 ml")).toBeTruthy();
    });

    it("does not flash an amount on first render", () => {
        render(<ConvertibleAmount amount={250} unit="g" ingredientText="Hladká mouka" />);

        expect(screen.getByText("250 g").className).not.toContain("animate-amount-flash");
    });

    it("flashes an amount after it changes, also with a conversion popover", () => {
        const { rerender } = render(<ConvertibleAmount amount={1} unit="lžíce" ingredientText="Olej" />);

        rerender(<ConvertibleAmount amount={2} unit="lžíce" ingredientText="Olej" />);

        expect(screen.getByText("2 lžíce").className).toContain("animate-amount-flash");
    });

    it("does not flash when only the factor input changes but the shown amount stays", () => {
        const { rerender } = render(<ConvertibleAmount amount={250} unit="g" ingredientText="Mouka" />);

        rerender(<ConvertibleAmount amount={250.0001} unit="g" ingredientText="Mouka" />);

        expect(screen.getByText("250 g").className).not.toContain("animate-amount-flash");
    });

    it("shows and converts a range", async () => {
        render(<ConvertibleAmount amount={2} amountMax={3} unit="lžíce" ingredientText="smetana" />);

        await userEvent.click(screen.getByRole("button", { name: "2–3 lžíce, převést" }));

        expect(await screen.findByText("2–3 lžíce ≈ 30–45 g · 30–45 ml")).toBeTruthy();
    });

    it("flashes a range when its upper end changes", () => {
        const { rerender } = render(<ConvertibleAmount amount={10} amountMax={12} unit="ks" ingredientText="Vejce" />);

        rerender(<ConvertibleAmount amount={10} amountMax={14} unit="ks" ingredientText="Vejce" />);

        expect(screen.getByText("10–14 ks").className).toContain("animate-amount-flash");
    });

    it("shows other units as plain text", () => {
        const { container } = render(<ConvertibleAmount amount={250} unit="g" ingredientText="Hladká mouka" />);

        expect(screen.queryByRole("button")).toBeNull();
        expect(container.textContent).toBe("250 g");
    });
});

describe("ignoring the tap that ends a swipe in cook mode", () => {
    it("CookStepText does not open the conversion while a swipe is ending", async () => {
        render(
            <TimersProvider>
                <CookStepText
                    text="Přidej {2 lžíce} mouky."
                    factor={1}
                    stepId={1}
                    stepNumber={1}
                    recipe={{ id: 1, name: "Bramboráky" }}
                    shouldIgnoreTap={() => true}
                />
            </TimersProvider>,
        );

        await userEvent.click(screen.getByRole("button", { name: "2 lžíce, převést" }));

        expect(screen.queryByText("2 lžíce ≈ 20 g · 30 ml")).toBeNull();
    });

    it("CookStepIngredients does not open the conversion while a swipe is ending", async () => {
        render(<CookStepIngredients ingredients={[oil]} portionsFactor={1} shouldIgnoreTap={() => true} />);

        await userEvent.click(screen.getByRole("button", { name: "1 lžíce, převést" }));

        expect(screen.queryByText(/1 lžíce ≈/)).toBeNull();
    });
});

describe("ScalableText conversions", () => {
    it("takes the ingredient name from the text after the amount", async () => {
        render(<ScalableText text="Přidej {2 lžíce} mouky." factor={1} />);

        await userEvent.click(screen.getByRole("button", { name: "2 lžíce, převést" }));

        expect(await screen.findByText("2 lžíce ≈ 20 g · 30 ml")).toBeTruthy();
    });

    it("shows only millilitres for an unknown ingredient", async () => {
        render(<ScalableText text="Přidej {2 lžíce} dračího ovoce." factor={1} />);

        await userEvent.click(screen.getByRole("button", { name: "2 lžíce, převést" }));

        expect(await screen.findByText("2 lžíce = 30 ml")).toBeTruthy();
    });
});

describe("textAfterAmount", () => {
    it("returns the words of the next text segment up to the first punctuation", () => {
        const segments = parseScalable("Přidej {2 lžíce} hladké mouky, cukru a soli.");

        expect(textAfterAmount(segments, 1)).toBe("hladké mouky");
    });

    it("returns at most four words", () => {
        const segments = parseScalable("Přidej {2 lžíce} jemně mleté hladké pšeničné mouky.");

        expect(textAfterAmount(segments, 1)).toBe("jemně mleté hladké pšeničné");
    });

    it("returns an empty string when no text follows", () => {
        const segments = parseScalable("Přidej {2 lžíce}");

        expect(textAfterAmount(segments, 1)).toBe("");
    });
});

describe("ingredient lists", () => {
    it("RecipeIngredientList offers the conversion of a scaled spoon amount", () => {
        render(<RecipeIngredientList ingredients={[oil]} portionsFactor={2} />);

        expect(screen.getByRole("button", { name: "2 lžíce, převést" })).toBeTruthy();
    });

    it("RecipeIngredientList scales both ends of a range", () => {
        const eggs: Ingredient = { ...oil, name: "Vejce", amount: 10, amountMax: 12, unit: "ks" };
        const { container } = render(<RecipeIngredientList ingredients={[eggs]} portionsFactor={2} />);

        expect(container.textContent).toContain("20–24 ks");
    });

    it("CookStepIngredients offers the conversion of a spoon amount", () => {
        render(<CookStepIngredients ingredients={[oil]} portionsFactor={1} />);

        expect(screen.getByRole("button", { name: "1 lžíce, převést" })).toBeTruthy();
    });

    it("the cook checklist shows no conversion button", () => {
        render(
            <CookIngredientChecklist
                ingredients={[{ ...oil, note: "nebo {1 lžičku} másla" }]}
                portionsFactor={1}
                checkedIds={new Set()}
                onToggle={vi.fn()}
            />,
        );

        expect(screen.queryByRole("button", { name: /převést/ })).toBeNull();
        expect(screen.getByRole("checkbox").textContent).toContain("1 lžíce");
    });

    it("the cook checklist and step ingredients show a scaled range", () => {
        const spoonRange: Ingredient = { ...oil, amount: 1, amountMax: 2 };
        render(
            <CookIngredientChecklist
                ingredients={[spoonRange]}
                portionsFactor={2}
                checkedIds={new Set()}
                onToggle={vi.fn()}
            />,
        );
        render(<CookStepIngredients ingredients={[spoonRange]} portionsFactor={2} />);

        expect(screen.getByRole("checkbox").textContent).toContain("2–4 lžíce");
        expect(screen.getByRole("button", { name: "2–4 lžíce, převést" })).toBeTruthy();
    });
});
