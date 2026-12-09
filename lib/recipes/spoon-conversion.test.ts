import { describe, expect, it } from "vitest";
import { describeConversion, gramsPerTablespoon, spoonUnitOf } from "./spoon-conversion";

describe("spoonUnitOf", () => {
    it.each([
        ["lžíce", "lžíce"],
        ["lžic", "lžíce"],
        ["PL", "lžíce"],
        ["lžičky", "lžička"],
        ["lžiček", "lžička"],
        ["ČL", "lžička"],
        ["hrnků", "hrnek"],
    ])("%s -> %s", (unit, expected) => expect(spoonUnitOf(unit)).toBe(expected));

    it("ignores other units", () => {
        expect(spoonUnitOf("g")).toBeNull();
        expect(spoonUnitOf("ks")).toBeNull();
        expect(spoonUnitOf("")).toBeNull();
    });
});

describe("gramsPerTablespoon", () => {
    it("finds an ingredient by its name without diacritics", () => {
        expect(gramsPerTablespoon("Hladká mouka")).toBe(10);
    });

    it("matches word stems, so other cases work in step text", () => {
        expect(gramsPerTablespoon("mouky a")).toBe(10);
        expect(gramsPerTablespoon("másla")).toBe(14);
    });

    it("prefers the longest match", () => {
        expect(gramsPerTablespoon("Moučkový cukr")).toBe(8);
        expect(gramsPerTablespoon("Arašídové máslo")).toBe(16);
    });

    it("prefers the earliest match, so later ingredients in step text do not win", () => {
        expect(gramsPerTablespoon("mouky prolisovaný česnek majoránku")).toBe(10);
    });

    it("returns null for an unknown ingredient", () => {
        expect(gramsPerTablespoon("Dračí ovoce")).toBeNull();
    });
});

describe("describeConversion", () => {
    it("gives weight and volume when the ingredient is known", () => {
        expect(describeConversion(2, "lžíce", "Hladká mouka")).toBe("2 lžíce ≈ 20 g · 30 ml");
    });

    it("gives only the volume when it is not", () => {
        expect(describeConversion(2, "lžíce", "Dračí ovoce")).toBe("2 lžíce = 30 ml");
    });

    it("uses a third of a tablespoon for a teaspoon and 16 for a cup", () => {
        expect(describeConversion(3, "lžičky", "cukr")).toBe("3 lžičky ≈ 12 g · 15 ml");
        expect(describeConversion(1, "hrnek", "mouka")).toBe("1 hrnek ≈ 160 g · 240 ml");
    });

    it("converts both ends of a range", () => {
        expect(describeConversion(2, "lžíce", "smetana", 3)).toBe("2–3 lžíce ≈ 30–45 g · 30–45 ml");
        expect(describeConversion(2, "lžíce", "Dračí ovoce", 3)).toBe("2–3 lžíce = 30–45 ml");
    });

    it("is null for units that are not spoons or cups", () => {
        expect(describeConversion(200, "g", "mouka")).toBeNull();
    });
});
