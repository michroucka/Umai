import { describe, expect, it } from "vitest";
import { filterRecipes } from "@/lib/recipes/filter-recipes";
import type { RecipeWithTags } from "@/lib/types";

function recipe(
    id: number,
    name: string,
    tags: string[],
    favorite = false,
    ingredientNames: string[] = [],
): RecipeWithTags {
    return { id, name, tags, favorite, ingredientNames } as RecipeWithTags;
}

const recipes = [
    recipe(1, "Gulášová polévka", ["Polévka", "Česká"], false, ["Hovězí plec", "Brambory", "Paprika"]),
    recipe(2, "Miso polévka", ["Polévka", "Asie"], false, ["Miso pasta", "Tofu"]),
    recipe(3, "Svíčková", ["Česká"], true, ["Hovězí svíčková", "Mrkev", "Smetana"]),
    recipe(4, "Pad thai", ["Asie"], true, ["Rýžové nudle", "Tofu", "Arašídy"]),
];

function names(result: RecipeWithTags[]) {
    return result.map((item) => item.name);
}

describe("filterRecipes", () => {
    it("keeps the order of the given recipes", () => {
        const reversed = [...recipes].reverse();
        expect(names(filterRecipes(reversed, { query: "polévka", tags: [], favoritesOnly: false }))).toEqual([
            "Miso polévka",
            "Gulášová polévka",
        ]);
    });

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

    it("finds recipes by an ingredient regardless of case and diacritics", () => {
        expect(names(filterRecipes(recipes, { query: "TOFU", tags: [], favoritesOnly: false }))).toEqual([
            "Miso polévka",
            "Pad thai",
        ]);
        expect(names(filterRecipes(recipes, { query: "hovezi", tags: [], favoritesOnly: false }))).toEqual([
            "Gulášová polévka",
            "Svíčková",
        ]);
    });

    it("needs every word of the query in the name or an ingredient", () => {
        expect(names(filterRecipes(recipes, { query: "tofu arašídy", tags: [], favoritesOnly: false }))).toEqual([
            "Pad thai",
        ]);
        expect(names(filterRecipes(recipes, { query: "polévka tofu", tags: [], favoritesOnly: false }))).toEqual([
            "Miso polévka",
        ]);
    });

    it("combines an ingredient query with tags and favorites", () => {
        expect(names(filterRecipes(recipes, { query: "tofu", tags: ["Polévka"], favoritesOnly: false }))).toEqual([
            "Miso polévka",
        ]);
        expect(names(filterRecipes(recipes, { query: "hovězí", tags: [], favoritesOnly: true }))).toEqual(["Svíčková"]);
    });
});
