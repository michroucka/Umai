import { describe, expect, it } from "vitest";
import { parsePrintPortions } from "@/lib/recipes/print-portions";

describe("parsePrintPortions", () => {
    it("takes the portions from the link", () => {
        expect(parsePrintPortions("6", 4)).toBe(6);
        expect(parsePrintPortions(["3", "8"], 4)).toBe(3);
    });

    it("falls back to the recipe portions for a missing or bad value", () => {
        for (const value of [undefined, "", "abc", "0", "2.5", "100", "-1"]) {
            expect(parsePrintPortions(value, 4)).toBe(4);
        }
    });
});
