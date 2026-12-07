// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toggleFavorite } from "@/lib/actions/toggle-favorite";
import { FavoriteButton } from "@/components/recipes/favorite-button";

vi.mock("@/lib/actions/toggle-favorite", () => ({ toggleFavorite: vi.fn() }));

beforeEach(() => {
    vi.mocked(toggleFavorite).mockReset();
});

afterEach(cleanup);

function pendingAction() {
    let resolve!: () => void;
    vi.mocked(toggleFavorite).mockReturnValue(new Promise<void>((done) => (resolve = done)));
    return () => resolve();
}

describe("FavoriteButton", () => {
    it("offers to add a recipe that is not a favorite", () => {
        render(<FavoriteButton recipeId={7} favorite={false} />);

        const button = screen.getByRole("button", { name: "Přidat do oblíbených" });
        expect(button.getAttribute("aria-pressed")).toBe("false");
    });

    it("offers to remove a favorite", () => {
        render(<FavoriteButton recipeId={7} favorite />);

        const button = screen.getByRole("button", { name: "Odebrat z oblíbených" });
        expect(button.getAttribute("aria-pressed")).toBe("true");
    });

    it("calls the action with the new value", async () => {
        vi.mocked(toggleFavorite).mockResolvedValue(undefined);
        render(<FavoriteButton recipeId={7} favorite={false} />);

        await userEvent.click(screen.getByRole("button", { name: "Přidat do oblíbených" }));

        expect(toggleFavorite).toHaveBeenCalledWith(7, true);
    });

    it("unmarks a favorite with false", async () => {
        vi.mocked(toggleFavorite).mockResolvedValue(undefined);
        render(<FavoriteButton recipeId={7} favorite />);

        await userEvent.click(screen.getByRole("button", { name: "Odebrat z oblíbených" }));

        expect(toggleFavorite).toHaveBeenCalledWith(7, false);
    });

    it("shows the heart as pressed right away, before the server answers", async () => {
        const finishAction = pendingAction();
        render(<FavoriteButton recipeId={7} favorite={false} />);

        await userEvent.click(screen.getByRole("button", { name: "Přidat do oblíbených" }));

        const button = screen.getByRole("button", { name: "Odebrat z oblíbených" });
        expect(button.getAttribute("aria-pressed")).toBe("true");
        finishAction();
    });

    it("returns to the previous state when the action fails", async () => {
        vi.mocked(toggleFavorite).mockRejectedValue(new Error("offline"));
        render(<FavoriteButton recipeId={7} favorite={false} />);

        await userEvent.click(screen.getByRole("button", { name: "Přidat do oblíbených" }));

        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Přidat do oblíbených" }).getAttribute("aria-pressed")).toBe(
                "false",
            ),
        );
    });
});
