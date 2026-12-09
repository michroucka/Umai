import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { devices, ingredients, pairingCodes, recipes, shoppingItems } from "@/db/schema";
import {
    addOwnShoppingItem,
    addRecipeToShopping,
    clearCheckedShoppingItems,
    removeRecipeFromShopping,
    setShoppingItemsChecked,
} from "@/lib/actions/shopping";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { getShoppingEntry, getShoppingList } from "@/lib/shopping/shopping-store";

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
    const [recipe] = await db.insert(recipes).values({ name: "Bábovka", portions: 4 }).returning();
    await db.insert(ingredients).values({ recipeId: recipe.id, name: "Mouka", amount: 200, unit: "g" });
    return recipe;
}

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(shoppingItems);
    await db.delete(devices);
    await db.delete(pairingCodes);
    vi.mocked(revalidatePath).mockClear();
});

describe("addRecipeToShopping", () => {
    it("puts the recipe and its ingredients on the list", async () => {
        await pairDevice();
        const recipe = await insertRecipe();

        await addRecipeToShopping(recipe.id, 4);

        const list = await getShoppingList();
        expect(list.recipes).toHaveLength(1);
        expect(list.items.map((item) => item.name)).toEqual(["Mouka"]);
    });

    it("clamps the portions to the maximum", async () => {
        await pairDevice();
        const recipe = await insertRecipe();

        await addRecipeToShopping(recipe.id, 500);

        expect((await getShoppingList()).recipes[0].portions).toBe(99);
    });

    it("leaves the skipped ingredients out", async () => {
        await pairDevice();
        const recipe = await insertRecipe();
        const [egg] = await db
            .insert(ingredients)
            .values({ recipeId: recipe.id, name: "Vejce", amount: 2, unit: "" })
            .returning();

        await addRecipeToShopping(recipe.id, 4, [egg.id]);

        expect((await getShoppingList()).items.map((item) => item.name)).toEqual(["Mouka"]);
        expect((await getShoppingEntry(recipe.id))?.skippedIngredientIds).toEqual([egg.id]);
    });

    it("rejects skipped ids that are not whole numbers and changes nothing", async () => {
        await pairDevice();
        const recipe = await insertRecipe();

        await expect(addRecipeToShopping(recipe.id, 4, [1.5])).rejects.toThrow();
        await expect(addRecipeToShopping(recipe.id, 4, "1" as unknown as number[])).rejects.toThrow();

        expect(await getShoppingList()).toEqual({ recipes: [], items: [] });
    });

    it("refreshes the shopping list and the detail", async () => {
        await pairDevice();
        const recipe = await insertRecipe();

        await addRecipeToShopping(recipe.id, 4);

        expect(revalidatePath).toHaveBeenCalledWith("/shopping");
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });
});

describe("addOwnShoppingItem", () => {
    it("stores the normalized name", async () => {
        await pairDevice();

        await addOwnShoppingItem("  2×   pečivo ");

        expect((await getShoppingList()).items.map((item) => item.name)).toEqual(["2× pečivo"]);
        expect(revalidatePath).toHaveBeenCalledWith("/shopping");
    });

    it("adds nothing for a blank name", async () => {
        await pairDevice();

        await addOwnShoppingItem("   ");

        expect((await getShoppingList()).items).toEqual([]);
    });
});

describe("setShoppingItemsChecked", () => {
    it("checks the given items", async () => {
        await pairDevice();
        await addOwnShoppingItem("Pečivo");
        const [item] = (await getShoppingList()).items;

        await setShoppingItemsChecked([item.id], true);

        expect((await getShoppingList()).items[0].checked).toBe(true);
        expect(revalidatePath).toHaveBeenCalledWith("/shopping");
    });
});

describe("removeRecipeFromShopping", () => {
    it("removes the recipe from the list", async () => {
        await pairDevice();
        const recipe = await insertRecipe();
        await addRecipeToShopping(recipe.id, 4);
        vi.mocked(revalidatePath).mockClear();

        await removeRecipeFromShopping(recipe.id);

        expect((await getShoppingList()).recipes).toEqual([]);
        expect(revalidatePath).toHaveBeenCalledWith("/shopping");
        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });
});

describe("clearCheckedShoppingItems", () => {
    it("deletes the checked items only", async () => {
        await pairDevice();
        await addOwnShoppingItem("Pečivo");
        await addOwnShoppingItem("Mléko");
        const [bread] = (await getShoppingList()).items;
        await setShoppingItemsChecked([bread.id], true);

        await clearCheckedShoppingItems();

        expect((await getShoppingList()).items.map((item) => item.name)).toEqual(["Mléko"]);
        expect(revalidatePath).toHaveBeenCalledWith("/shopping");
    });

    it("revalidates the detail of a recipe it drops from the list", async () => {
        await pairDevice();
        const recipe = await insertRecipe();
        await addRecipeToShopping(recipe.id, 4);
        const { items } = await getShoppingList();
        await setShoppingItemsChecked(
            items.map((item) => item.id),
            true,
        );
        vi.mocked(revalidatePath).mockClear();

        await clearCheckedShoppingItems();

        expect(revalidatePath).toHaveBeenCalledWith(`/recipes/${recipe.id}`);
    });
});

describe("without a paired device", () => {
    it("rejects every action and changes nothing", async () => {
        await pairDevice();
        const recipe = await insertRecipe();
        await addOwnShoppingItem("Pečivo");
        const [item] = (await getShoppingList()).items;
        const before = await getShoppingList();
        mockDeviceCookie(undefined);

        const actions = [
            () => addRecipeToShopping(recipe.id, 4),
            () => addOwnShoppingItem("Mléko"),
            () => setShoppingItemsChecked([item.id], true),
            () => removeRecipeFromShopping(recipe.id),
            () => clearCheckedShoppingItems(),
        ];
        for (const action of actions) {
            await expect(action()).rejects.toThrow("NEXT_REDIRECT");
        }

        expect(await getShoppingList()).toEqual(before);
    });
});
