// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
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
    lastCookedAt: null,
    cookNotes: [],
    sourceUrl: null,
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

    it("links the source in a new tab, named by the site", () => {
        render(<RecipeHeading recipe={{ ...recipe, sourceUrl: "https://tiktok.com/@kuchar/video/1" }} />);

        const sourceLink = screen.getByRole("link", { name: "TikTok" });
        expect(sourceLink.getAttribute("href")).toBe("https://tiktok.com/@kuchar/video/1");
        expect(sourceLink.getAttribute("target")).toBe("_blank");
        expect(sourceLink.getAttribute("rel")).toBe("noopener noreferrer");
    });

    it("names a web source by its domain", () => {
        render(<RecipeHeading recipe={{ ...recipe, sourceUrl: "https://www.recepty.cz/recept/bramboracka" }} />);

        expect(screen.getByRole("link", { name: "recepty.cz" })).toBeTruthy();
    });

    it("shows no source link without a usable source", () => {
        render(<RecipeHeading recipe={{ ...recipe, sourceUrl: "javascript:alert(1)" }} />);

        expect(screen.queryByRole("link", { name: /javascript/ })).toBeNull();
        expect(screen.getAllByRole("link")).toHaveLength(2);
    });

    it("shows when the recipe was last cooked", () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-12-06T12:00:00Z"));
        try {
            render(<RecipeHeading recipe={{ ...recipe, lastCookedAt: "2026-12-05T12:00:00.000Z" }} />);

            expect(screen.getByText("Naposledy vařeno včera")).toBeTruthy();
        } finally {
            vi.useRealTimers();
        }
    });

    it("shows no last-cooked line for a recipe that was never cooked", () => {
        render(<RecipeHeading recipe={recipe} />);

        expect(screen.queryByText(/Naposledy vařeno/)).toBeNull();
    });
});
