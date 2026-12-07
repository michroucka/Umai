// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RecipeCard } from "@/components/recipes/recipe-card";
import type { RecipeWithTags } from "@/lib/types";

vi.mock("@/lib/actions/toggle-favorite", () => ({ toggleFavorite: vi.fn() }));

afterEach(cleanup);

function recipe(favorite: boolean): RecipeWithTags {
    return {
        id: 3,
        name: "Svíčková",
        tags: [] as string[],
        ingredientNames: [] as string[],
        favorite,
        image: null,
        prepTime: null,
        portions: 2,
    } as RecipeWithTags;
}

describe("RecipeCard", () => {
    it("keeps the heart outside the recipe link", () => {
        render(<RecipeCard recipe={recipe(false)} index={0} />);

        const heart = screen.getByRole("button", { name: "Přidat do oblíbených" });
        expect(heart.closest("a")).toBeNull();
        expect(screen.getByRole("link").getAttribute("href")).toBe("/recipes/3");
    });

    it("shows the favorite state on the heart", () => {
        render(<RecipeCard recipe={recipe(true)} index={0} />);

        const heart = screen.getByRole("button", { name: "Odebrat z oblíbených" });
        expect(heart.getAttribute("aria-pressed")).toBe("true");
    });
});
