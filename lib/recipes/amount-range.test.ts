import { describe, expect, it } from "vitest";
import { normalizeAmountMax } from "./amount-range";

describe("normalizeAmountMax", () => {
    it("keeps an upper end above the amount", () => {
        expect(normalizeAmountMax(10, 12)).toBe(12);
    });

    it("drops an upper end without an amount", () => {
        expect(normalizeAmountMax(null, 12)).toBeNull();
        expect(normalizeAmountMax(undefined, 12)).toBeNull();
        expect(normalizeAmountMax(0, 12)).toBeNull();
    });

    it("drops an upper end that is not above the amount", () => {
        expect(normalizeAmountMax(10, 10)).toBeNull();
        expect(normalizeAmountMax(10, 8)).toBeNull();
    });

    it("returns null when there is no upper end", () => {
        expect(normalizeAmountMax(10, null)).toBeNull();
        expect(normalizeAmountMax(10, undefined)).toBeNull();
    });
});
