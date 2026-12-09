import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { ingredients, recipes, shoppingItems, shoppingRecipes } from "@/db/schema";
import {
    deleteCheckedItems,
    getShoppingList,
    getShoppingEntry,
    insertOwnItem,
    putRecipeInList,
    removeRecipeFromList,
    setItemsChecked,
} from "@/lib/shopping/shopping-store";

async function insertBabovka() {
    const [recipe] = await db.insert(recipes).values({ name: "Bábovka", portions: 4 }).returning();
    await db.insert(ingredients).values([
        { recipeId: recipe.id, name: "Mouka", amount: 200, unit: "g" },
        { recipeId: recipe.id, name: "Vejce", amount: 3, amountMax: 4, unit: "" },
        { recipeId: recipe.id, name: "Sůl", amount: null, unit: "dle chuti" },
    ]);
    return recipe;
}

async function itemNamed(name: string) {
    const { items } = await getShoppingList();
    return items.find((item) => item.name === name)!;
}

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(shoppingItems);
});

async function ingredientIdsByName(recipeId: number) {
    const rows = await db.select().from(ingredients).where(eq(ingredients.recipeId, recipeId));
    return Object.fromEntries(rows.map((row) => [row.name, row.id]));
}

describe("putRecipeInList with skipped ingredients", () => {
    it("leaves the skipped ingredients out", async () => {
        const recipe = await insertBabovka();
        const ids = await ingredientIdsByName(recipe.id);

        putRecipeInList(recipe.id, 4, [ids["Vejce"]]);

        expect((await getShoppingList()).items.map((item) => item.name).sort()).toEqual(["Mouka", "Sůl"]);
    });

    it("stores the skipped ids sorted and drops ids of other recipes", async () => {
        const recipe = await insertBabovka();
        const other = await insertBabovka();
        const ids = await ingredientIdsByName(recipe.id);
        const otherIds = await ingredientIdsByName(other.id);

        putRecipeInList(recipe.id, 4, [ids["Sůl"], otherIds["Mouka"], ids["Mouka"]]);

        expect(await getShoppingEntry(recipe.id)).toEqual({
            portions: 4,
            skippedIngredientIds: [ids["Mouka"], ids["Sůl"]],
        });
    });

    it("replaces the items on a re-add with a different skipped set and keeps bought ticks", async () => {
        const recipe = await insertBabovka();
        const ids = await ingredientIdsByName(recipe.id);
        putRecipeInList(recipe.id, 4, [ids["Vejce"]]);
        setItemsChecked([(await itemNamed("Mouka")).id], true);

        putRecipeInList(recipe.id, 4, [ids["Sůl"]]);

        const { items } = await getShoppingList();
        expect(items.map((item) => item.name).sort()).toEqual(["Mouka", "Vejce"]);
        expect(await itemNamed("Mouka")).toMatchObject({ checked: true });
        expect(await itemNamed("Vejce")).toMatchObject({ checked: false });
        expect((await getShoppingEntry(recipe.id))?.skippedIngredientIds).toEqual([ids["Sůl"]]);
    });

    it("keeps the recipe on the list without items when every ingredient is skipped", async () => {
        const recipe = await insertBabovka();
        const ids = Object.values(await ingredientIdsByName(recipe.id));

        putRecipeInList(recipe.id, 4, ids);

        const list = await getShoppingList();
        expect(list.recipes).toHaveLength(1);
        expect(list.items).toEqual([]);
    });
});

describe("putRecipeInList", () => {
    it("scales the ingredients to the portions", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 8);

        const { items } = await getShoppingList();
        expect(items).toHaveLength(3);
        expect(items.find((i) => i.name === "Mouka")).toMatchObject({ amount: 400, amountMax: null, unit: "g" });
        expect(items.find((i) => i.name === "Vejce")).toMatchObject({ amount: 6, amountMax: 8, unit: "" });
        expect(items.find((i) => i.name === "Sůl")).toMatchObject({ amount: null, amountMax: null, unit: "dle chuti" });
        for (const item of items) {
            expect(item.recipeId).toBe(recipe.id);
            expect(item.ingredientId).not.toBeNull();
            expect(item.checked).toBe(false);
        }
        expect(await getShoppingEntry(recipe.id)).toEqual({ portions: 8, skippedIngredientIds: [] });
    });

    it("keeps ticks and addedAt on a re-add", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 8);
        const addedAt = (await db.select().from(shoppingRecipes).get())!.addedAt;
        setItemsChecked([(await itemNamed("Mouka")).id], true);

        putRecipeInList(recipe.id, 2);

        const { recipes: listed, items } = await getShoppingList();
        expect(items).toHaveLength(3);
        expect(await itemNamed("Mouka")).toMatchObject({ amount: 100, checked: true });
        expect(await itemNamed("Vejce")).toMatchObject({ checked: false });
        expect(listed).toEqual([{ recipeId: recipe.id, name: "Bábovka", portions: 2 }]);
        expect((await db.select().from(shoppingRecipes).get())!.addedAt).toBe(addedAt);
    });

    it("starts an ingredient added after the first add unticked", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 4);
        setItemsChecked(
            (await getShoppingList()).items.map((i) => i.id),
            true,
        );
        await db.insert(ingredients).values({ recipeId: recipe.id, name: "Cukr", amount: 100, unit: "g" });

        putRecipeInList(recipe.id, 4);

        expect(await itemNamed("Cukr")).toMatchObject({ checked: false });
        expect(await itemNamed("Mouka")).toMatchObject({ checked: true });
    });

    it("throws for a missing recipe", () => {
        expect(() => putRecipeInList(999999, 2)).toThrow();
    });
});

describe("insertOwnItem", () => {
    it("adds an item without a recipe, unit or amount", async () => {
        insertOwnItem("Mléko");

        const { items } = await getShoppingList();
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ name: "Mléko", recipeId: null, unit: null, amount: null, checked: false });
    });
});

describe("deleteCheckedItems", () => {
    it("removes a recipe whose items are all ticked", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 4);
        setItemsChecked(
            (await getShoppingList()).items.map((i) => i.id),
            true,
        );

        expect(deleteCheckedItems()).toEqual([recipe.id]);

        const list = await getShoppingList();
        expect(list.recipes).toEqual([]);
        expect(list.items).toEqual([]);
    });

    it("keeps a recipe with an unticked item", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 4);
        setItemsChecked([(await itemNamed("Mouka")).id], true);

        expect(deleteCheckedItems()).toEqual([]);

        const list = await getShoppingList();
        expect(list.recipes).toHaveLength(1);
        expect(list.items.map((i) => i.name).sort()).toEqual(["Sůl", "Vejce"]);
    });

    it("deletes ticked own items and keeps unticked ones", async () => {
        insertOwnItem("Mléko");
        insertOwnItem("Chleba");
        setItemsChecked([(await itemNamed("Mléko")).id], true);

        expect(deleteCheckedItems()).toEqual([]);

        expect((await getShoppingList()).items.map((i) => i.name)).toEqual(["Chleba"]);
    });
});

describe("removeRecipeFromList", () => {
    it("deletes the entry and its items but keeps own items", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 4);
        insertOwnItem("Mléko");

        removeRecipeFromList(recipe.id);

        const list = await getShoppingList();
        expect(list.recipes).toEqual([]);
        expect(list.items.map((i) => i.name)).toEqual(["Mléko"]);
    });
});

describe("cascade", () => {
    it("removes the entry and items when the recipe is deleted", async () => {
        const recipe = await insertBabovka();
        putRecipeInList(recipe.id, 4);

        await db.delete(recipes).where(eq(recipes.id, recipe.id));

        const list = await getShoppingList();
        expect(list.recipes).toEqual([]);
        expect(list.items).toEqual([]);
    });
});

describe("getShoppingEntry", () => {
    it("is null for a recipe not in the list", async () => {
        const recipe = await insertBabovka();
        expect(await getShoppingEntry(recipe.id)).toBeNull();
    });
});
