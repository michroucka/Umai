// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RecipeHero } from "@/components/recipes/recipe-hero";
import type { RecipeWithDetails } from "@/lib/types";
import { rememberHomeListSearch } from "@/components/recipes/home-list-href";

const recipe = {
    id: 1,
    name: "Guláš",
    image: null,
    favorite: false,
    prepTime: null,
    lastCookedAt: null,
} as unknown as RecipeWithDetails;

beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

function backLinkHref() {
    render(
        <RecipeHero
            recipe={recipe}
            sheetTopRef={{ current: null }}
            printHref="/recipes/1/print"
            onShare={() => {}}
            onDelete={() => {}}
        />,
    );
    return screen.getByRole("link", { name: "Zpět" }).getAttribute("href");
}

describe("RecipeHero back link", () => {
    it("returns to the unfiltered home page when the list was never filtered", () => {
        expect(backLinkHref()).toBe("/");
    });

    it("returns to the home page with the query the list had", () => {
        rememberHomeListSearch("?tag=Pol%C3%A9vka&tag=%C4%8Cesk%C3%A1");

        expect(backLinkHref()).toBe("/?tag=Pol%C3%A9vka&tag=%C4%8Cesk%C3%A1");
    });

    it("returns to the unfiltered home page after the filter was cleared", () => {
        rememberHomeListSearch("?tag=Pol%C3%A9vka");
        rememberHomeListSearch("");

        expect(backLinkHref()).toBe("/");
    });
});
