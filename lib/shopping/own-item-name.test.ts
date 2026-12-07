import { describe, expect, it } from "vitest";
import { normalizeOwnItemName } from "@/lib/shopping/own-item-name";

describe("normalizeOwnItemName", () => {
    it("trims and collapses spaces", () => {
        expect(normalizeOwnItemName("  2×   pečivo ")).toBe("2× pečivo");
    });

    it("returns an empty string for blank input", () => {
        expect(normalizeOwnItemName("   ")).toBe("");
    });

    it("cuts to 100 characters", () => {
        expect(normalizeOwnItemName("a".repeat(150))).toHaveLength(100);
    });

    it("does not leave a trailing space after cutting", () => {
        expect(normalizeOwnItemName(`${"a".repeat(99)} b`)).toBe("a".repeat(99));
    });
});
