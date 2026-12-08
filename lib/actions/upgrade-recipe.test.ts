import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { devices, ingredients, pairingCodes, recipes, steps } from "@/db/schema";
import { applyRecipeUpgrade, proposeRecipeUpgrade } from "@/lib/actions/upgrade-recipe";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import type { UpgradeProposal } from "@/lib/recipes/recipe-upgrade";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
    RedirectType: { push: "push", replace: "replace" },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const parseMock = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
    const original = await importOriginal<typeof import("@anthropic-ai/sdk")>();
    class MockAnthropic extends original.default {
        beta = { messages: { parse: parseMock } } as unknown as InstanceType<typeof original.default>["beta"];
    }
    return { ...original, default: Object.assign(MockAnthropic, original.default) };
});

const STALE_ERROR = "Recept se mezitím změnil, načti vylepšení znovu.";

function mockDeviceCookie(token: string | undefined) {
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name === DEVICE_COOKIE_NAME && token ? { name, value: token } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

async function insertRecipe() {
    const [recipe] = await db.insert(recipes).values({ name: "Palačinky", portions: 4 }).returning();
    const [ingredient] = await db
        .insert(ingredients)
        .values({ recipeId: recipe.id, name: "Mouka", amount: 200, unit: "g", note: null })
        .returning();
    const [step] = await db
        .insert(steps)
        .values({ recipeId: recipe.id, stepOrder: 0, content: "Smíchej mouku s mlékem." })
        .returning();
    return { recipe, ingredient, step };
}

async function storedStepContents(recipeId: number) {
    const rows = await db.select().from(steps).where(eq(steps.recipeId, recipeId)).orderBy(asc(steps.stepOrder));
    return rows.map((row) => row.content);
}

const originalApiKey = process.env.ANTHROPIC_API_KEY;

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(devices);
    await db.delete(pairingCodes);

    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, "Kuchyně");
    if (!paired) throw new Error("pairing failed");
    mockDeviceCookie(paired.token);
    vi.mocked(revalidatePath).mockClear();
});

afterEach(() => {
    if (originalApiKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalApiKey;
});

describe("applyRecipeUpgrade", () => {
    it("saves the proposal, refreshes the detail and redirects to it", async () => {
        const { recipe, ingredient, step } = await insertRecipe();
        const proposal: UpgradeProposal = {
            steps: [{ id: step.id, content: "Smíchej {200 g} mouky s mlékem." }],
            ingredientNotes: [{ id: ingredient.id, note: "hladká" }],
        };

        await expect(applyRecipeUpgrade(recipe.id, proposal)).rejects.toThrow(`NEXT_REDIRECT /recipes/${recipe.id}`);

        expect(await storedStepContents(recipe.id)).toEqual(["Smíchej {200 g} mouky s mlékem."]);
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
        expect(redirect).toHaveBeenCalledWith(`/recipes/${recipe.id}`, "replace");
    });

    it("returns the stale error for a step id of another recipe and writes nothing", async () => {
        const { recipe, ingredient } = await insertRecipe();
        const { step: foreignStep } = await insertRecipe();
        const proposal: UpgradeProposal = {
            steps: [{ id: foreignStep.id, content: "Cizí krok" }],
            ingredientNotes: [{ id: ingredient.id, note: null }],
        };

        expect(await applyRecipeUpgrade(recipe.id, proposal)).toEqual({ error: STALE_ERROR });

        expect(await storedStepContents(recipe.id)).toEqual(["Smíchej mouku s mlékem."]);
        expect(await storedStepContents(foreignStep.recipeId)).toEqual(["Smíchej mouku s mlékem."]);
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("returns the stale error for a malformed proposal", async () => {
        const { recipe, step } = await insertRecipe();
        const malformed = { steps: [{ id: String(step.id), content: 42 }] } as unknown as UpgradeProposal;

        expect(await applyRecipeUpgrade(recipe.id, malformed)).toEqual({ error: STALE_ERROR });

        expect(await storedStepContents(recipe.id)).toEqual(["Smíchej mouku s mlékem."]);
    });

    it("returns the stale error for an invalid recipe id", async () => {
        const proposal: UpgradeProposal = { steps: [], ingredientNotes: [] };

        for (const invalidId of [0, -1, 1.5, Number.NaN]) {
            expect(await applyRecipeUpgrade(invalidId, proposal)).toEqual({ error: STALE_ERROR });
        }
    });

    it("rejects a request without a paired device and writes nothing", async () => {
        const { recipe, ingredient, step } = await insertRecipe();
        mockDeviceCookie(undefined);

        await expect(
            applyRecipeUpgrade(recipe.id, {
                steps: [{ id: step.id, content: "Změněno" }],
                ingredientNotes: [{ id: ingredient.id, note: null }],
            }),
        ).rejects.toThrow("NEXT_REDIRECT");

        expect(await storedStepContents(recipe.id)).toEqual(["Smíchej mouku s mlékem."]);
    });
});

describe("proposeRecipeUpgrade", () => {
    it("returns the API key error when the key is missing", async () => {
        const { recipe } = await insertRecipe();
        delete process.env.ANTHROPIC_API_KEY;

        expect(await proposeRecipeUpgrade(recipe.id)).toEqual({ ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." });
    });

    it("returns an error for an unknown recipe before calling the AI", async () => {
        const { recipe } = await insertRecipe();
        process.env.ANTHROPIC_API_KEY = "test-key";
        const fetchSpy = vi.spyOn(globalThis, "fetch");

        expect(await proposeRecipeUpgrade(recipe.id + 100)).toEqual({ ok: false, error: "Recept neexistuje." });

        expect(fetchSpy).not.toHaveBeenCalled();
        fetchSpy.mockRestore();
    });

    it.each([0, -1, 1.5, Number.NaN])(
        "returns an error for the invalid recipe id %s before calling the AI",
        async (id) => {
            process.env.ANTHROPIC_API_KEY = "test-key";
            const fetchSpy = vi.spyOn(globalThis, "fetch");

            expect(await proposeRecipeUpgrade(id)).toEqual({ ok: false, error: "Recept neexistuje." });

            expect(fetchSpy).not.toHaveBeenCalled();
            fetchSpy.mockRestore();
        },
    );

    it("returns the stale error for a refine proposal that no longer matches the recipe, without calling the AI", async () => {
        const { recipe, ingredient, step } = await insertRecipe();
        process.env.ANTHROPIC_API_KEY = "test-key";
        const fetchSpy = vi.spyOn(globalThis, "fetch");
        parseMock.mockClear();
        const staleProposal: UpgradeProposal = {
            steps: [{ id: step.id + 1000, content: "Smíchej mouku s mlékem." }],
            ingredientNotes: [{ id: ingredient.id, note: null }],
        };

        expect(await proposeRecipeUpgrade(recipe.id, { proposal: staleProposal, note: "Máslo jen na formu" })).toEqual({
            ok: false,
            error: STALE_ERROR,
        });

        expect(parseMock).not.toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();
        fetchSpy.mockRestore();
    });

    describe("with a mocked AI response", () => {
        beforeEach(() => {
            process.env.ANTHROPIC_API_KEY = "test-key";
            parseMock.mockReset();
        });

        it("returns the proposal when the parsed output is valid", async () => {
            const { recipe, ingredient, step } = await insertRecipe();
            const proposal: UpgradeProposal = {
                steps: [{ id: step.id, content: "Smíchej {200 g} mouky s mlékem." }],
                ingredientNotes: [{ id: ingredient.id, note: null }],
            };
            parseMock.mockResolvedValue({ stop_reason: "end_turn", parsed_output: proposal });

            expect(await proposeRecipeUpgrade(recipe.id)).toEqual({ ok: true, proposal });
        });

        it("returns the invalid proposal error when the parsed output does not match the recipe", async () => {
            const { recipe, ingredient } = await insertRecipe();
            const proposal: UpgradeProposal = {
                steps: [{ id: 999999, content: "Cizí krok" }],
                ingredientNotes: [{ id: ingredient.id, note: null }],
            };
            parseMock.mockResolvedValue({ stop_reason: "end_turn", parsed_output: proposal });

            expect(await proposeRecipeUpgrade(recipe.id)).toEqual({
                ok: false,
                error: "AI vrátila neplatný návrh, zkus to znovu.",
            });
        });

        it("returns the invalid proposal error when the output could not be parsed", async () => {
            const { recipe } = await insertRecipe();
            parseMock.mockResolvedValue({ stop_reason: "end_turn", parsed_output: null });

            expect(await proposeRecipeUpgrade(recipe.id)).toEqual({
                ok: false,
                error: "AI vrátila neplatný návrh, zkus to znovu.",
            });
        });
    });

    it.each([
        ["a blank note", "   "],
        ["a note that is too long", "x".repeat(1001)],
    ])("rejects %s before calling the AI", async (_, note) => {
        const { recipe, ingredient, step } = await insertRecipe();
        process.env.ANTHROPIC_API_KEY = "test-key";
        const fetchSpy = vi.spyOn(globalThis, "fetch");
        const proposal: UpgradeProposal = {
            steps: [{ id: step.id, content: "Smíchej mouku s mlékem." }],
            ingredientNotes: [{ id: ingredient.id, note: null }],
        };

        expect(await proposeRecipeUpgrade(recipe.id, { proposal, note })).toEqual({
            ok: false,
            error: "Poznámku pro AI se nepodařilo zpracovat.",
        });

        expect(fetchSpy).not.toHaveBeenCalled();
        fetchSpy.mockRestore();
    });

    it("rejects a malformed refine proposal before calling the AI", async () => {
        const { recipe } = await insertRecipe();
        process.env.ANTHROPIC_API_KEY = "test-key";
        const malformed = { steps: "nic", ingredientNotes: [] } as unknown as UpgradeProposal;

        expect(await proposeRecipeUpgrade(recipe.id, { proposal: malformed, note: "Máslo jen na formu" })).toEqual({
            ok: false,
            error: "Poznámku pro AI se nepodařilo zpracovat.",
        });
    });

    it("rejects a request without a paired device", async () => {
        const { recipe } = await insertRecipe();
        process.env.ANTHROPIC_API_KEY = "test-key";
        mockDeviceCookie(undefined);

        await expect(proposeRecipeUpgrade(recipe.id)).rejects.toThrow("NEXT_REDIRECT");
    });
});
