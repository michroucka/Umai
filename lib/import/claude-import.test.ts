import { beforeEach, describe, expect, it, vi } from "vitest";
import { requestImportedRecipe, type ImportedRecipe } from "@/lib/import/claude-import";

const parseMock = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
    const original = await importOriginal<typeof import("@anthropic-ai/sdk")>();
    class MockAnthropic extends original.default {
        beta = { messages: { parse: parseMock } } as unknown as InstanceType<typeof original.default>["beta"];
    }
    return { ...original, default: Object.assign(MockAnthropic, original.default) };
});

function parsedRecipe(overrides: Partial<ImportedRecipe> = {}): ImportedRecipe {
    return {
        name: "Guacamole",
        description: null,
        portions: 2,
        prepTimeMinutes: null,
        imageUrl: null,
        noRecipeReason: null,
        ingredients: [{ name: " avokádo", amount: 2, amountMax: null, unit: "ks", note: null }],
        steps: ["Rozmačkejte {2} avokáda."],
        tags: ["předkrm"],
        ...overrides,
    };
}

describe("requestImportedRecipe", () => {
    beforeEach(() => parseMock.mockReset());

    it("returns an error when the model finds no recipe", async () => {
        parseMock.mockResolvedValue({
            stop_reason: "end_turn",
            parsed_output: parsedRecipe({ noRecipeReason: "Video je o cestování." }),
        });

        expect(await requestImportedRecipe("text", [])).toEqual({
            ok: false,
            error: "V podkladech není recept: Video je o cestování.",
        });
    });

    it("keeps the plain error when the reason is blank", async () => {
        parseMock.mockResolvedValue({
            stop_reason: "end_turn",
            parsed_output: parsedRecipe({ noRecipeReason: "  " }),
        });

        expect(await requestImportedRecipe("text", [])).toEqual({ ok: false, error: "V podkladech není recept." });
    });

    it("normalizes ingredient names and tag spelling", async () => {
        parseMock.mockResolvedValue({ stop_reason: "end_turn", parsed_output: parsedRecipe() });

        const result = await requestImportedRecipe("text", ["Předkrm"]);

        expect(result).toMatchObject({
            ok: true,
            recipe: { ingredients: [{ name: "Avokádo" }], tags: ["Předkrm"] },
        });
    });
});
