import { describe, expect, it } from "vitest";
import { filterRecipes } from "@/lib/recipes/filter-recipes";
import type { RecipeWithTags } from "@/lib/types";

function recipe(id: number, name: string, tags: string[], favorite = false): RecipeWithTags {
    return { id, name, tags, favorite } as RecipeWithTags;
}

const recipes = [
    recipe(1, "Gulášová polévka", ["Polévka", "Česká"]),
    recipe(2, "Miso polévka", ["Polévka", "Asie"]),
    recipe(3, "Svíčková", ["Česká"], true),
    recipe(4, "Pad thai", ["Asie"], true),
];

function names(result: RecipeWithTags[]) {
    return result.map((item) => item.name);
}

describe("filterRecipes", () => {
    it("returns every recipe without a query or tags", () => {
        expect(filterRecipes(recipes, { query: "", tags: [], favoritesOnly: false })).toEqual(recipes);
    });

    it("keeps only recipes that have all selected tags", () => {
        expect(names(filterRecipes(recipes, { query: "", tags: ["Polévka", "Česká"], favoritesOnly: false }))).toEqual([
            "Gulášová polévka",
        ]);
    });

    it("matches tags regardless of case and diacritics", () => {
        expect(names(filterRecipes(recipes, { query: "", tags: ["ceska"], favoritesOnly: false }))).toEqual([
            "Gulášová polévka",
            "Svíčková",
        ]);
    });

    it("keeps only favorites when favoritesOnly is set", () => {
        expect(names(filterRecipes(recipes, { query: "", tags: [], favoritesOnly: true }))).toEqual([
            "Svíčková",
            "Pad thai",
        ]);
    });

    it("combines favoritesOnly with a tag", () => {
        expect(names(filterRecipes(recipes, { query: "", tags: ["Asie"], favoritesOnly: true }))).toEqual(["Pad thai"]);
    });

    it("keeps all recipes when favoritesOnly is false", () => {
        expect(filterRecipes(recipes, { query: "", tags: [], favoritesOnly: false })).toEqual(recipes);
    });

    it("combines the name query with the tags", () => {
        expect(names(filterRecipes(recipes, { query: "  POLEVKA ", tags: ["Asie"], favoritesOnly: false }))).toEqual([
            "Miso polévka",
        ]);
    });
});
