import { describe, expect, it } from "vitest";
import { ingredientsMentionedInStep } from "@/lib/recipes/step-ingredients";

function namesIn(stepText: string, names: string[]) {
    return ingredientsMentionedInStep(
        names.map((name) => ({ name })),
        stepText,
    ).map((ingredient) => ingredient.name);
}

describe("ingredientsMentionedInStep", () => {
    it("finds ingredients in inflected forms and ignores case and diacritics", () => {
        expect(namesIn("Smíchej {500 g} mouky s mlékem.", ["Mouka", "Mléko", "Sůl"])).toEqual(["Mouka", "Mléko"]);
        expect(namesIn("Na másle osmahni CIBULI.", ["Máslo", "Cibule"])).toEqual(["Máslo", "Cibule"]);
    });

    it("matches a multi-word name by any of its words", () => {
        expect(namesIn("Přilij smetanu.", ["Smetana ke šlehání"])).toEqual(["Smetana ke šlehání"]);
    });

    it("keeps the order of the ingredient list", () => {
        expect(namesIn("Přidej mléko a pak mouku.", ["Mouka", "Mléko"])).toEqual(["Mouka", "Mléko"]);
    });

    it("needs the whole word when a name is shorter than the stem", () => {
        expect(namesIn("Dochuť solí.", ["Sůl"])).toEqual([]);
        expect(namesIn("Přidej sůl.", ["Sůl"])).toEqual(["Sůl"]);
    });

    it("does not match unrelated words that only share a short prefix", () => {
        expect(namesIn("Posyp mletým pepřem.", ["Mléko"])).toEqual([]);
    });

    it("returns nothing for a step without ingredients", () => {
        expect(namesIn("Nech odpočinout.", ["Mouka", "Mléko"])).toEqual([]);
    });
});
