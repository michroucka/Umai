// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addRecipeToShopping } from "@/lib/actions/shopping";
import { ShoppingButton } from "@/components/recipes/shopping-button";
import type { ShoppingEntry } from "@/lib/types";

vi.mock("@/lib/actions/shopping", () => ({ addRecipeToShopping: vi.fn() }));

beforeEach(() => {
    vi.mocked(addRecipeToShopping).mockReset();
});

afterEach(cleanup);

function pendingAction() {
    let resolve!: () => void;
    vi.mocked(addRecipeToShopping).mockReturnValue(new Promise<void>((done) => (resolve = done)));
    return () => resolve();
}

function renderButton({
    portions = 4,
    preparedIds = new Set<number>(),
    shoppingEntry = null,
}: {
    portions?: number;
    preparedIds?: ReadonlySet<number>;
    shoppingEntry?: ShoppingEntry | null;
} = {}) {
    render(
        <ShoppingButton
            recipeId={7}
            portions={portions}
            ingredientIds={[1, 2, 3]}
            preparedIds={preparedIds}
            shoppingEntry={shoppingEntry}
        />,
    );
}

describe("ShoppingButton", () => {
    it("adds a recipe that is not in the list with the chosen portions", async () => {
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        renderButton({ portions: 6 });

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(7, 6, []);
    });

    it("sends the prepared ingredients of the recipe as skipped", async () => {
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        renderButton({ preparedIds: new Set([3, 1, 99]) });

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(7, 4, [1, 3]);
    });

    it("shows a recipe in the list with the same portions and prepared set as done and does nothing on tap", async () => {
        renderButton({ preparedIds: new Set([2]), shoppingEntry: { portions: 4, skippedIngredientIds: [2] } });

        const button = screen.getByRole("button", { name: "V nákupu" });
        expect(button.getAttribute("aria-disabled")).toBe("true");

        await userEvent.click(button);

        expect(addRecipeToShopping).not.toHaveBeenCalled();
    });

    it("updates the list when the portions differ from the listed ones", async () => {
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        renderButton({ portions: 2, shoppingEntry: { portions: 4, skippedIngredientIds: [] } });

        await userEvent.click(screen.getByRole("button", { name: "Upravit nákup" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(7, 2, []);
    });

    it("updates the list when only the prepared ingredients differ", async () => {
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        renderButton({ preparedIds: new Set([1]), shoppingEntry: { portions: 4, skippedIngredientIds: [2] } });

        await userEvent.click(screen.getByRole("button", { name: "Upravit nákup" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(7, 4, [1]);
    });

    it("is disabled with nothing to buy when every ingredient is prepared", async () => {
        renderButton({ preparedIds: new Set([1, 2, 3]) });

        const button = screen.getByRole<HTMLButtonElement>("button", { name: "Vše mám" });
        expect(button.disabled).toBe(true);

        await userEvent.click(button);

        expect(addRecipeToShopping).not.toHaveBeenCalled();
    });

    it("is disabled while the action runs", async () => {
        const finishAction = pendingAction();
        renderButton();

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Do nákupu" }).disabled).toBe(true);
        finishAction();
    });

    it("logs a failed action instead of throwing", async () => {
        const error = new Error("offline");
        vi.mocked(addRecipeToShopping).mockRejectedValue(error);
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        renderButton();

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        await vi.waitFor(() => expect(consoleError).toHaveBeenCalledWith(error));
        consoleError.mockRestore();
    });
});
