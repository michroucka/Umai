import { beforeEach, describe, expect, it, vi } from "vitest";
import { importRecipe } from "@/lib/actions/import-recipe";
import { requestImportedRecipe, type ImportedRecipe } from "@/lib/import/claude-import";

vi.mock("@/lib/auth/session", () => ({ requireDevice: vi.fn() }));
vi.mock("@/lib/recipes/tags", () => ({ listTagNames: vi.fn(async () => []) }));
vi.mock("@/lib/import/recipe-source", () => ({ fetchRecipeSource: vi.fn(async () => "Text stránky") }));
vi.mock("@/lib/import/claude-import", () => ({ requestImportedRecipe: vi.fn() }));

const guacamole = { name: "Guacamole" } as ImportedRecipe;

beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.mocked(requestImportedRecipe).mockResolvedValue({ ok: true, recipe: guacamole });
});

describe("importRecipe", () => {
    it("returns the link in the stored form with a recipe imported from it", async () => {
        const result = await importRecipe("https://www.recepty.cz/guacamole/?utm_source=x");

        expect(result).toEqual({ ok: true, recipe: guacamole, sourceUrl: "https://recepty.cz/guacamole" });
    });

    it("returns no link for pasted text", async () => {
        expect(await importRecipe("Guacamole: avokádo, limetka")).toEqual({ ok: true, recipe: guacamole });
    });

    it("returns no link that the form would refuse as too long", async () => {
        const result = await importRecipe(`https://recepty.cz/${"a".repeat(2100)}`);

        expect(result).toEqual({ ok: true, recipe: guacamole });
    });

    it("passes a failed import through", async () => {
        vi.mocked(requestImportedRecipe).mockResolvedValue({ ok: false, error: "Chyba" });

        expect(await importRecipe("https://recepty.cz/guacamole")).toEqual({ ok: false, error: "Chyba" });
    });
});
