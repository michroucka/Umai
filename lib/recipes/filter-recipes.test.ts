import { describe, expect, it } from "vitest";
import { filterRecipes } from "@/lib/recipes/filter-recipes";
import type { RecipeWithTags } from "@/lib/types";

function recipe(id: number, name: string, tags: string[]): RecipeWithTags {
    return { id, name, tags } as RecipeWithTags;
}

const recipes = [
    recipe(1, "Gulášová polévka", ["Polévka", "Česká"]),
    recipe(2, "Miso polévka", ["Polévka", "Asie"]),
    recipe(3, "Svíčková", ["Česká"]),
];

function names(result: RecipeWithTags[]) {
    return result.map((item) => item.name);
}

describe("filterRecipes", () => {
    it("returns every recipe without a query or tags", () => {
        expect(filterRecipes(recipes, { query: "", tags: [] })).toEqual(recipes);
    });

    it("keeps only recipes that have all selected tags", () => {
        expect(names(filterRecipes(recipes, { query: "", tags: ["Polévka", "Česká"] }))).toEqual(["Gulášová polévka"]);
    });

    it("matches tags regardless of case and diacritics", () => {
        expect(names(filterRecipes(recipes, { query: "", tags: ["ceska"] }))).toEqual(["Gulášová polévka", "Svíčková"]);
    });

    it("combines the name query with the tags", () => {
        expect(names(filterRecipes(recipes, { query: "  POLEVKA ", tags: ["Asie"] }))).toEqual(["Miso polévka"]);
    });
});
