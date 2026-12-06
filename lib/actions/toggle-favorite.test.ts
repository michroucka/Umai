import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { devices, pairingCodes, recipes } from "@/db/schema";
import { toggleFavorite } from "@/lib/actions/toggle-favorite";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function mockDeviceCookie(token: string | undefined) {
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name === DEVICE_COOKIE_NAME && token ? { name, value: token } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

async function pairDevice() {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, "Kuchyně");
    if (!paired) throw new Error("pairing failed");
    mockDeviceCookie(paired.token);
}

async function insertRecipe() {
    const [recipe] = await db.insert(recipes).values({ name: "Palačinky", portions: 4 }).returning();
    return recipe;
}

async function isFavorite(recipeId: number) {
    const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, recipeId) });
    return recipe?.favorite;
}

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(devices);
    await db.delete(pairingCodes);
    vi.mocked(revalidatePath).mockClear();
});

describe("toggleFavorite", () => {
    it("marks a recipe as favorite and back", async () => {
        await pairDevice();
        const recipe = await insertRecipe();

        await toggleFavorite(recipe.id, true);
        expect(await isFavorite(recipe.id)).toBe(true);

        await toggleFavorite(recipe.id, false);
        expect(await isFavorite(recipe.id)).toBe(false);
    });

    it("refreshes the list and the detail", async () => {
        await pairDevice();
        const recipe = await insertRecipe();

        await toggleFavorite(recipe.id, true);

        expect(revalidatePath).toHaveBeenCalledWith("/");
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });

    it("rejects a request without a paired device and changes nothing", async () => {
        mockDeviceCookie(undefined);
        const recipe = await insertRecipe();

        await expect(toggleFavorite(recipe.id, true)).rejects.toThrow("NEXT_REDIRECT");

        expect(await isFavorite(recipe.id)).toBe(false);
    });
});
