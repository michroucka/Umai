// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addRecipeToShopping } from "@/lib/actions/shopping";
import { ShoppingButton } from "@/components/recipes/shopping-button";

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

describe("ShoppingButton", () => {
    it("adds a recipe that is not in the list with the chosen portions", async () => {
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        render(<ShoppingButton recipeId={7} portions={6} shoppingPortions={null} />);

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(7, 6);
    });

    it("shows a recipe in the list with the same portions as done and does nothing on tap", async () => {
        render(<ShoppingButton recipeId={7} portions={4} shoppingPortions={4} />);

        const button = screen.getByRole("button", { name: "V nákupu" });
        expect(button.getAttribute("aria-disabled")).toBe("true");

        await userEvent.click(button);

        expect(addRecipeToShopping).not.toHaveBeenCalled();
    });

    it("updates the list when the portions differ from the listed ones", async () => {
        vi.mocked(addRecipeToShopping).mockResolvedValue(undefined);
        render(<ShoppingButton recipeId={7} portions={2} shoppingPortions={4} />);

        await userEvent.click(screen.getByRole("button", { name: "Upravit nákup" }));

        expect(addRecipeToShopping).toHaveBeenCalledWith(7, 2);
    });

    it("is disabled while the action runs", async () => {
        const finishAction = pendingAction();
        render(<ShoppingButton recipeId={7} portions={4} shoppingPortions={null} />);

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Do nákupu" }).disabled).toBe(true);
        finishAction();
    });

    it("logs a failed action instead of throwing", async () => {
        const error = new Error("offline");
        vi.mocked(addRecipeToShopping).mockRejectedValue(error);
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        render(<ShoppingButton recipeId={7} portions={4} shoppingPortions={null} />);

        await userEvent.click(screen.getByRole("button", { name: "Do nákupu" }));

        await vi.waitFor(() => expect(consoleError).toHaveBeenCalledWith(error));
        consoleError.mockRestore();
    });
});
