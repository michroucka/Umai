import { describe, expect, it } from "vitest";
import {
    MAX_TAGS_PER_RECIPE,
    normalizeTagNames,
    parseTagsField,
    tagKey,
    withExistingSpelling,
    withTags,
} from "@/lib/recipes/tag-names";

describe("tagKey", () => {
    it("ignores case, diacritics and surrounding spaces", () => {
        expect(tagKey("  Česká ")).toBe("ceska");
    });
});

describe("normalizeTagNames", () => {
    it("trims, dedupes by key, drops junk and cuts long names", () => {
        expect(normalizeTagNames(["  česká ", "Česká", "ceska", "", 5, "a".repeat(40)])).toEqual([
            "Česká",
            "A" + "a".repeat(29),
        ]);
    });

    it("caps the number of tags", () => {
        const names = Array.from({ length: 12 }, (_, index) => `Tag ${String.fromCharCode(97 + index)}`);
        expect(normalizeTagNames(names)).toHaveLength(MAX_TAGS_PER_RECIPE);
    });

    it("returns an empty array for non-arrays", () => {
        expect(normalizeTagNames("x")).toEqual([]);
        expect(normalizeTagNames(null)).toEqual([]);
    });

    it("collapses inner whitespace and capitalizes the first letter", () => {
        expect(normalizeTagNames(["rychlá   večeře"])).toEqual(["Rychlá večeře"]);
    });
});

describe("parseTagsField", () => {
    it("normalizes the names in a JSON array", () => {
        expect(parseTagsField(JSON.stringify(["polévka", " Polévka ", "rychlovka"]))).toEqual(["Polévka", "Rychlovka"]);
    });

    it("returns no tags for a missing field, invalid JSON or a file", () => {
        expect(parseTagsField(null)).toEqual([]);
        expect(parseTagsField("[not json")).toEqual([]);
        expect(parseTagsField(new File([""], "tags.json"))).toEqual([]);
    });
});

describe("withExistingSpelling", () => {
    it("reuses the spelling of an existing tag", () => {
        expect(withExistingSpelling(["ceska", "Nové"], ["Česká"])).toEqual(["Česká", "Nové"]);
    });

    it("normalizes and deduplicates the names", () => {
        expect(withExistingSpelling(["  polévka ", "POLÉVKA", "", "rychlovka"], [])).toEqual(["Polévka", "Rychlovka"]);
    });

    it("matches an existing tag even when the name has extra spaces", () => {
        expect(withExistingSpelling(["rychla   vecere"], ["Rychlá večeře"])).toEqual(["Rychlá večeře"]);
    });
});

describe("withTags", () => {
    it("appends the new names in the existing spelling and keeps the selected ones", () => {
        expect(withTags(["Asie"], ["polevka", "asie"], ["Polévka"])).toEqual(["Asie", "Polévka"]);
    });
});
