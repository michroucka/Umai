import { describe, expect, it } from "vitest";
import { sortRecipesByName } from "@/lib/recipes/sort-recipes";

function named(...names: string[]) {
    return names.map((name) => ({ name }));
}

describe("sortRecipesByName", () => {
    it("follows the Czech alphabet with diacritics and ch", () => {
        const sorted = sortRecipesByName(named("Ivan", "Chleba", "Hrách", "Čočka", "Cibule"));
        expect(sorted.map((recipe) => recipe.name)).toEqual(["Cibule", "Čočka", "Hrách", "Chleba", "Ivan"]);
    });

    it("ignores case", () => {
        const sorted = sortRecipesByName(named("zelí", "Avokádo", "bramboračka"));
        expect(sorted.map((recipe) => recipe.name)).toEqual(["Avokádo", "bramboračka", "zelí"]);
    });

    it("does not change the given array", () => {
        const recipes = named("B", "A");
        sortRecipesByName(recipes);
        expect(recipes.map((recipe) => recipe.name)).toEqual(["B", "A"]);
    });
});
