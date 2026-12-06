import { describe, expect, it } from "vitest";
import { buildImportMessage, matchExistingTags } from "@/lib/import/import-prompt";

describe("buildImportMessage", () => {
    it("lists the existing tags after the source", () => {
        expect(buildImportMessage("Recept", undefined, ["Polévka", "Česká"])).toBe(
            "Recept\n\nExistující štítky: Polévka, Česká",
        );
    });

    it("says there are none when no tag exists", () => {
        expect(buildImportMessage("Recept", undefined, [])).toBe("Recept\n\nExistující štítky: žádné");
    });

    it("adds the trimmed user instructions before the tags", () => {
        expect(buildImportMessage("Recept", "  bez cibule ", ["Polévka"])).toBe(
            "Recept\n\nDoplňující pokyny uživatele:\nbez cibule\n\nExistující štítky: Polévka",
        );
    });

    it("ignores blank instructions", () => {
        expect(buildImportMessage("Recept", "   ", [])).toBe("Recept\n\nExistující štítky: žádné");
    });
});

describe("matchExistingTags", () => {
    it("reuses the spelling of an existing tag", () => {
        expect(matchExistingTags(["ceska", "Nové"], ["Česká"])).toEqual(["Česká", "Nové"]);
    });

    it("normalizes and deduplicates the suggestions", () => {
        expect(matchExistingTags(["  polévka ", "POLÉVKA", "", "rychlovka"], [])).toEqual(["Polévka", "Rychlovka"]);
    });
});
