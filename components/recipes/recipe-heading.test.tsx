// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { RecipeHeading } from "@/components/recipes/recipe-heading";
import type { RecipeWithDetails } from "@/lib/types";

afterEach(cleanup);

const recipe = {
    id: 3,
    name: "Bramboračka",
    prepTime: null,
    ingredients: [],
    tags: ["Česká", "Polévka"],
} as unknown as RecipeWithDetails;

describe("RecipeHeading", () => {
    it("links each tag to the home page filtered by it", () => {
        render(<RecipeHeading recipe={recipe} />);

        const tagLinks = within(screen.getByRole("list", { name: "Štítky" })).getAllByRole("link");
        expect(tagLinks.map((link) => link.getAttribute("href"))).toEqual([
            "/?tag=" + encodeURIComponent("Česká"),
            "/?tag=Pol%C3%A9vka",
        ]);
    });
});
