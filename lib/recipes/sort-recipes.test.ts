import { describe, expect, it } from "vitest";
import { isRecipeSort, sortRecipes, sortRecipesByName } from "@/lib/recipes/sort-recipes";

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

function recipe(id: number, name: string, date: string | null = null) {
    return { id, name, date };
}

describe("isRecipeSort", () => {
    it("accepts only the known sorts", () => {
        expect(["name", "newest", "cooked"].every(isRecipeSort)).toBe(true);
        expect(isRecipeSort("rating")).toBe(false);
        expect(isRecipeSort(undefined)).toBe(false);
    });
});

describe("sortRecipes", () => {
    const nameSorted = [
        recipe(3, "Avokádo", "2026-12-01T10:00:00.000Z"),
        recipe(1, "Bramboračka", null),
        recipe(4, "Čočka", "2026-12-05T10:00:00.000Z"),
        recipe(2, "Dýně", null),
        recipe(5, "Eidam", "2026-12-01T10:00:00.000Z"),
    ];

    it("keeps the name order for name", () => {
        expect(sortRecipes(nameSorted, "name", {}).map((r) => r.id)).toEqual([3, 1, 4, 2, 5]);
    });

    it("puts the newest first, same dates by newer id, recipes without a date last", () => {
        expect(sortRecipes(nameSorted, "newest", {}).map((r) => r.id)).toEqual([4, 5, 3, 2, 1]);
    });

    it("puts the most recently cooked first and never cooked ones last by name", () => {
        const lastCookedAtById = { 1: "2026-12-02T10:00:00.000Z", 5: "2026-12-08T10:00:00.000Z" };
        expect(sortRecipes(nameSorted, "cooked", lastCookedAtById).map((r) => r.id)).toEqual([5, 1, 3, 4, 2]);
    });

    it("does not change the given array", () => {
        const recipes = [...nameSorted];
        sortRecipes(recipes, "newest", {});
        expect(recipes).toEqual(nameSorted);
    });
});
