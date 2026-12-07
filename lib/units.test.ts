import { describe, expect, it } from "vitest";
import { filterUnitSuggestions, UNITS } from "@/lib/units";

describe("filterUnitSuggestions", () => {
    it("returns every unit for an empty query", () => {
        expect(filterUnitSuggestions(UNITS, "")).toEqual(UNITS);
        expect(filterUnitSuggestions(UNITS, "  ")).toEqual(UNITS);
    });

    it("keeps units containing the query, ignoring case and diacritics", () => {
        expect(filterUnitSuggestions(UNITS, "LZI")).toEqual(["lžíce", "lžičky"]);
        expect(filterUnitSuggestions(UNITS, "dle")).toEqual(["dle chuti", "dle potřeby"]);
        expect(filterUnitSuggestions(UNITS, "g")).toEqual(["g"]);
    });

    it("returns nothing for a unit that is not suggested", () => {
        expect(filterUnitSuggestions(UNITS, "hrnek")).toEqual([]);
    });
});
