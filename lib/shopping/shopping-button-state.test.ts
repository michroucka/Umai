import { describe, expect, it } from "vitest";
import { shoppingButtonState, skippedIdsToSend } from "@/lib/shopping/shopping-button-state";

const ingredientIds = [1, 2, 3];

describe("skippedIdsToSend", () => {
    it("keeps only prepared ids of the recipe, sorted", () => {
        expect(skippedIdsToSend([3, 1, 2], new Set([3, 9, 1]))).toEqual([1, 3]);
    });
});

describe("shoppingButtonState", () => {
    it("offers adding a recipe that is not in the list", () => {
        expect(shoppingButtonState({ portions: 4, ingredientIds, preparedIds: new Set(), shoppingEntry: null })).toBe(
            "add",
        );
    });

    it("is in the list with the same portions and the same prepared set", () => {
        expect(
            shoppingButtonState({
                portions: 4,
                ingredientIds,
                preparedIds: new Set([3, 2]),
                shoppingEntry: { portions: 4, skippedIngredientIds: [2, 3] },
            }),
        ).toBe("inList");
    });

    it("offers an update when only the prepared set differs", () => {
        expect(
            shoppingButtonState({
                portions: 4,
                ingredientIds,
                preparedIds: new Set([2]),
                shoppingEntry: { portions: 4, skippedIngredientIds: [] },
            }),
        ).toBe("update");
    });

    it("offers an update when the portions differ", () => {
        expect(
            shoppingButtonState({
                portions: 2,
                ingredientIds,
                preparedIds: new Set(),
                shoppingEntry: { portions: 4, skippedIngredientIds: [] },
            }),
        ).toBe("update");
    });

    it("ignores prepared ids that are not ingredients of the recipe", () => {
        expect(
            shoppingButtonState({
                portions: 4,
                ingredientIds,
                preparedIds: new Set([42]),
                shoppingEntry: { portions: 4, skippedIngredientIds: [] },
            }),
        ).toBe("inList");
    });

    it("has nothing to buy when every ingredient is prepared, even when listed", () => {
        expect(
            shoppingButtonState({
                portions: 4,
                ingredientIds,
                preparedIds: new Set([1, 2, 3]),
                shoppingEntry: { portions: 4, skippedIngredientIds: [] },
            }),
        ).toBe("allPrepared");
    });

    it("treats a recipe without ingredients as before", () => {
        expect(
            shoppingButtonState({ portions: 4, ingredientIds: [], preparedIds: new Set(), shoppingEntry: null }),
        ).toBe("add");
    });
});
