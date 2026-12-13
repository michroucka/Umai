import { describe, expect, it } from "vitest";
import { buildRecipeShareText, scaledPlainText } from "@/lib/recipes/recipe-share-text";
import type { Ingredient, Step } from "@/lib/types";

function ingredient(overrides: Partial<Ingredient>): Ingredient {
    return { id: 1, recipeId: 1, name: "", note: null, amount: null, amountMax: null, unit: "", ...overrides };
}

function step(content: string, stepOrder: number): Step {
    return { id: stepOrder, recipeId: 1, stepOrder, content };
}

const guacamole = {
    name: "Guacamole",
    portions: 2,
    prepTime: 15,
    sourceUrl: "https://example.com/guacamole",
    ingredients: [
        ingredient({ name: "avokádo", amount: 2, unit: "ks", note: "zralé" }),
        ingredient({ name: "limetka", amount: 0.5, unit: "ks" }),
        ingredient({ name: "sůl", unit: "špetka" }),
    ],
    steps: [step("Rozmačkejte avokádo.", 1), step("Přidejte {1 lžíci} limetkové šťávy.", 2)],
};

describe("scaledPlainText", () => {
    it("replaces amounts with scaled plain quantities", () => {
        expect(scaledPlainText("Přidejte {250 g} mouky a {1/2 lžičky} soli.", 4)).toBe(
            "Přidejte 1 kg mouky a 2 lžičky soli.",
        );
    });
});

describe("buildRecipeShareText", () => {
    it("formats the whole recipe for a message", () => {
        expect(buildRecipeShareText(guacamole, 2)).toBe(
            [
                "*Guacamole* (2 porce, 15 min)",
                "",
                "Suroviny:",
                "• 2 ks avokádo – zralé",
                "• ½ ks limetka",
                "• špetka sůl",
                "",
                "Postup:",
                "1. Rozmačkejte avokádo.",
                "2. Přidejte 1 lžíci limetkové šťávy.",
                "",
                "Zdroj: https://example.com/guacamole",
            ].join("\n"),
        );
    });

    it("scales amounts to the chosen portions", () => {
        const text = buildRecipeShareText(guacamole, 4);
        expect(text).toContain("*Guacamole* (4 porce, 15 min)");
        expect(text).toContain("• 4 ks avokádo – zralé");
        expect(text).toContain("2. Přidejte 2 lžíci limetkové šťávy.");
    });

    it("leaves out the prep time, empty sections and a missing source", () => {
        const text = buildRecipeShareText(
            { ...guacamole, prepTime: null, sourceUrl: null, ingredients: [], steps: [] },
            5,
        );
        expect(text).toBe("*Guacamole* (5 porcí)");
    });
});
