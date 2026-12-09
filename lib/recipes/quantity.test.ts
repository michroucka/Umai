import { describe, expect, it } from "vitest";
import { formatQuantity, formatQuantityRange } from "@/lib/recipes/quantity";

describe("formatQuantity", () => {
    it("switches grams to kilograms from 1000", () => {
        expect(formatQuantity(2400, "g")).toBe("2,4 kg");
        expect(formatQuantity(1000, "g")).toBe("1 kg");
    });
    it("switches kilograms to grams below 1 kg", () => {
        expect(formatQuantity(0.25, "kg")).toBe("250 g");
    });
    it("does the same for millilitres and litres", () => {
        expect(formatQuantity(1500, "ml")).toBe("1,5 l");
        expect(formatQuantity(0.3, "l")).toBe("300 ml");
    });
    it("rounds grams and millilitres to fives from 100, whole from 10, halves below", () => {
        expect(formatQuantity(333, "g")).toBe("335 g");
        expect(formatQuantity(12.4, "ml")).toBe("12 ml");
        expect(formatQuantity(2.3, "g")).toBe("2,5 g");
        expect(formatQuantity(0.1, "g")).toBe("0,5 g");
    });
    it("rounds other units to quarters shown as fractions", () => {
        expect(formatQuantity(1.5, "lžíce")).toBe("1½ lžíce");
        expect(formatQuantity(0.75, "lžičky")).toBe("¾ lžičky");
        expect(formatQuantity(1 / 3, "hrnku")).toBe("¼ hrnku");
        expect(formatQuantity(0.05, "ks")).toBe("¼ ks");
        expect(formatQuantity(3, "ks")).toBe("3 ks");
    });
    it("keeps unknown units", () => {
        expect(formatQuantity(2.5, "dl")).toBe("2½ dl");
        expect(formatQuantity(2, "stroužky")).toBe("2 stroužky");
    });
    it("prints only the number when there is no unit", () => {
        expect(formatQuantity(1, "")).toBe("1");
    });
    it("treats metric units case-insensitively", () => {
        expect(formatQuantity(1200, "G")).toBe("1,2 kg");
    });
    it("groups thousands with a no-break space (cs-CZ)", () => {
        expect(formatQuantity(1500, "ks")).toBe("1\u00a0500 ks");
    });
    it("hides floating point noise from portion scaling", () => {
        expect(formatQuantity(200 * (3 / 4), "g")).toBe("150 g");
    });
});

describe("formatQuantityRange", () => {
    it("shares the unit when both ends use the same one", () => {
        expect(formatQuantityRange(10, 12, "ks")).toBe("10–12 ks");
        expect(formatQuantityRange(800, 900, "g")).toBe("800–900 g");
        expect(formatQuantityRange(0.5, 1, "lžíce")).toBe("½–1 lžíce");
        expect(formatQuantityRange(1, 1.5, "kg")).toBe("1–1,5 kg");
    });
    it("keeps both units when the ends switch units", () => {
        expect(formatQuantityRange(800, 1200, "g")).toBe("800 g–1,2 kg");
    });
    it("formats unitless counts", () => {
        expect(formatQuantityRange(2, 3, "")).toBe("2–3");
    });
    it("returns a single amount without an upper end", () => {
        expect(formatQuantityRange(10, null, "ks")).toBe("10 ks");
        expect(formatQuantityRange(10, undefined, "ks")).toBe("10 ks");
    });
    it("returns a single amount when both ends round to the same text", () => {
        expect(formatQuantityRange(1000, 1001, "g")).toBe("1 kg");
    });
});
