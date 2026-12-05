// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import RecipeNotFound from "@/app/(app)/recipes/[id]/not-found";

afterEach(cleanup);

describe("RecipeNotFound", () => {
    it("says the recipe was not found in the page heading", () => {
        render(<RecipeNotFound />);

        expect(screen.getByRole("heading", { level: 1, name: "Recept nebyl nalezen" })).toBeTruthy();
    });

    it("links back to the recipe list", () => {
        render(<RecipeNotFound />);

        const backLink = screen.getByRole("link", { name: /Zpět na recepty/ });
        expect(backLink.getAttribute("href")).toBe("/");
    });
});
