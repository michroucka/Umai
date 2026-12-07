import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { cooks, devices, pairingCodes, recipes } from "@/db/schema";
import { recordCook } from "@/lib/actions/record-cook";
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

async function insertRecipe() {
    const [recipe] = await db.insert(recipes).values({ name: "Palačinky", portions: 4 }).returning();
    return recipe;
}

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(devices);
    await db.delete(pairingCodes);
    vi.mocked(revalidatePath).mockClear();
});

describe("recordCook", () => {
    it("stores one cook for the recipe and refreshes the list and the detail", async () => {
        const { code } = await createPairingCode();
        const paired = await redeemPairingCode(code, "Kuchyně");
        if (!paired) throw new Error("pairing failed");
        mockDeviceCookie(paired.token);
        const recipe = await insertRecipe();

        const cookId = await recordCook(recipe.id);

        const stored = await db.select().from(cooks);
        expect(stored.map((cook) => cook.id)).toEqual([cookId]);
        expect(stored.map((cook) => cook.recipeId)).toEqual([recipe.id]);
        expect(revalidatePath).toHaveBeenCalledWith("/");
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });

    it("rejects a request without a paired device and stores nothing", async () => {
        mockDeviceCookie(undefined);
        const recipe = await insertRecipe();

        await expect(recordCook(recipe.id)).rejects.toThrow("NEXT_REDIRECT");

        expect(await db.select().from(cooks)).toEqual([]);
    });
});
