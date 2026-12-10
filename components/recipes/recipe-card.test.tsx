// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RecipeCard } from "@/components/recipes/recipe-card";
import type { RecipeWithTags } from "@/lib/types";

vi.mock("@/lib/actions/toggle-favorite", () => ({ toggleFavorite: vi.fn() }));

afterEach(cleanup);

function recipe(favorite: boolean, needsReview = false): RecipeWithTags {
    return {
        id: 3,
        name: "Svíčková",
        tags: [] as string[],
        ingredientNames: [] as string[],
        favorite,
        needsReview,
        image: null,
        prepTime: null,
        portions: 2,
    } as RecipeWithTags;
}

describe("RecipeCard", () => {
    it("loads a thumbnail of an uploaded photo lazily", () => {
        const { container } = render(
            <RecipeCard recipe={{ ...recipe(false), image: "/uploads/svickova.webp" }} index={0} />,
        );

        const photo = container.querySelector("img");
        expect(photo?.getAttribute("src")).toBe("/uploads/thumbs/svickova.webp");
        expect(photo?.getAttribute("loading")).toBe("lazy");
    });

    it("lets only the first screenful of cards wait for their turn to rise", () => {
        const { container } = render(<RecipeCard recipe={recipe(false)} index={40} />);

        expect((container.firstElementChild as HTMLElement).style.getPropertyValue("--i")).toBe("10");
    });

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

    it("shows the review badge only for a recipe that needs review", () => {
        render(<RecipeCard recipe={recipe(false, true)} index={0} />);
        expect(screen.getByText("Ke kontrole")).toBeTruthy();

        cleanup();
        render(<RecipeCard recipe={recipe(false, false)} index={0} />);
        expect(screen.queryByText("Ke kontrole")).toBeNull();
    });
});
