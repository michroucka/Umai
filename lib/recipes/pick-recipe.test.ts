import { describe, expect, it } from "vitest";
import { buildPickPool, pickRecipe } from "@/lib/recipes/pick-recipe";

function recipe(id: number) {
    return { id };
}

describe("buildPickPool", () => {
    it("skips recently cooked recipes", () => {
        expect(buildPickPool([recipe(1), recipe(2), recipe(3)], [2])).toEqual({
            pool: [recipe(1), recipe(3)],
            skippedRecent: true,
        });
    });

    it("falls back to all visible recipes when everything was cooked", () => {
        expect(buildPickPool([recipe(1)], [1])).toEqual({ pool: [recipe(1)], skippedRecent: false });
    });

    it("reports no skip when nothing visible was cooked", () => {
        expect(buildPickPool([recipe(1)], [9]).skippedRecent).toBe(false);
    });
});

describe("pickRecipe", () => {
    it("picks by the random source", () => {
        expect(pickRecipe([recipe(1), recipe(2), recipe(3)], null, () => 0.5)).toEqual(recipe(2));
    });

    it("never repeats the previous pick when there is a choice", () => {
        expect(pickRecipe([recipe(1), recipe(2)], 1, () => 0)).toEqual(recipe(2));
    });

    it("repeats the only recipe", () => {
        expect(pickRecipe([recipe(1)], 1)).toEqual(recipe(1));
    });

    it("returns undefined for an empty pool", () => {
        expect(pickRecipe([], null)).toBeUndefined();
    });
});
