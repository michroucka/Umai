import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { cooks, devices, pairingCodes, recipes } from "@/db/schema";
import { deleteCookNote, saveCookNote } from "@/lib/actions/cook-notes";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { COOK_NOTE_MAX_LENGTH, insertCook, setCookNote } from "@/lib/recipes/cooks";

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

async function insertRecipeWithCook() {
    const [recipe] = await db.insert(recipes).values({ name: "Palačinky", portions: 4 }).returning();
    return { recipe, cookId: insertCook(recipe.id) };
}

async function storedNotes() {
    return (await db.select().from(cooks)).map((cook) => cook.note);
}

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

describe("saveCookNote", () => {
    it("stores the trimmed note and refreshes the recipe detail", async () => {
        const { recipe, cookId } = await insertRecipeWithCook();

        await saveCookNote(cookId, "  Příště méně soli.  ");

        expect(await storedNotes()).toEqual(["Příště méně soli."]);
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });

    it("rejects a blank note and keeps the stored one", async () => {
        const { cookId } = await insertRecipeWithCook();
        setCookNote(cookId, "Původní");

        await expect(saveCookNote(cookId, "   ")).rejects.toThrow();

        expect(await storedNotes()).toEqual(["Původní"]);
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("rejects a note that is too long", async () => {
        const { cookId } = await insertRecipeWithCook();

        await expect(saveCookNote(cookId, "x".repeat(COOK_NOTE_MAX_LENGTH + 1))).rejects.toThrow();

        expect(await storedNotes()).toEqual([null]);
    });

    it("rejects an unknown cook without writing or refreshing", async () => {
        const { cookId } = await insertRecipeWithCook();

        await expect(saveCookNote(cookId + 100, "Poznámka")).rejects.toThrow();

        expect(await storedNotes()).toEqual([null]);
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("rejects a request without a paired device and stores nothing", async () => {
        const { cookId } = await insertRecipeWithCook();
        mockDeviceCookie(undefined);

        await expect(saveCookNote(cookId, "Poznámka")).rejects.toThrow("NEXT_REDIRECT");

        expect(await storedNotes()).toEqual([null]);
    });
});

describe("deleteCookNote", () => {
    it("clears the note, keeps the cook and refreshes the recipe detail", async () => {
        const { recipe, cookId } = await insertRecipeWithCook();
        setCookNote(cookId, "Poznámka");

        await deleteCookNote(cookId);

        expect(await storedNotes()).toEqual([null]);
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });

    it("does nothing for an unknown cook", async () => {
        const { cookId } = await insertRecipeWithCook();

        await deleteCookNote(cookId + 100);

        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("rejects a request without a paired device and keeps the note", async () => {
        const { cookId } = await insertRecipeWithCook();
        setCookNote(cookId, "Poznámka");
        mockDeviceCookie(undefined);

        await expect(deleteCookNote(cookId)).rejects.toThrow("NEXT_REDIRECT");

        expect(await storedNotes()).toEqual(["Poznámka"]);
    });
});
