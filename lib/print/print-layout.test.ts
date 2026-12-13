import { describe, expect, it } from "vitest";
import { splitIntoTwoColumns, usesWideIngredientList } from "@/lib/print/print-layout";

describe("usesWideIngredientList", () => {
    it("keeps up to 10 ingredients beside the steps", () => {
        expect(usesWideIngredientList(10)).toBe(false);
        expect(usesWideIngredientList(11)).toBe(true);
    });
});

describe("splitIntoTwoColumns", () => {
    it("fills the first column first", () => {
        expect(splitIntoTwoColumns([1, 2, 3, 4, 5])).toEqual([
            [1, 2, 3],
            [4, 5],
        ]);
        expect(splitIntoTwoColumns([1, 2])).toEqual([[1], [2]]);
    });
});
