import { asc, eq, inArray, notExists } from "drizzle-orm";
import { db } from "@/db";
import { ingredients, recipes, shoppingItems, shoppingRecipes } from "@/db/schema";
import type { ShoppingEntry, ShoppingItem, ShoppingListRecipe } from "@/lib/types";

export function putRecipeInList(recipeId: number, portions: number, skippedIngredientIds: number[] = []) {
    db.transaction((tx) => {
        const recipe = tx.select().from(recipes).where(eq(recipes.id, recipeId)).get();
        if (!recipe) throw new Error(`Recipe ${recipeId} does not exist`);
        const allIngredients = tx.select().from(ingredients).where(eq(ingredients.recipeId, recipeId)).all();
        const requestedSkips = new Set(skippedIngredientIds);
        const ownSkippedIds = allIngredients
            .map((ingredient) => ingredient.id)
            .filter((id) => requestedSkips.has(id))
            .sort((a, b) => a - b);
        const ingredientsToBuy = allIngredients.filter((ingredient) => !requestedSkips.has(ingredient.id));

        const checkedIngredientIds = new Set(
            tx
                .select()
                .from(shoppingItems)
                .where(eq(shoppingItems.recipeId, recipeId))
                .all()
                .filter((item) => item.checked && item.ingredientId !== null)
                .map((item) => item.ingredientId),
        );

        const now = new Date().toISOString();
        tx.insert(shoppingRecipes)
            .values({ recipeId, portions, addedAt: now, skippedIngredientIds: ownSkippedIds })
            .onConflictDoUpdate({
                target: shoppingRecipes.recipeId,
                set: { portions, skippedIngredientIds: ownSkippedIds },
            })
            .run();
        tx.delete(shoppingItems).where(eq(shoppingItems.recipeId, recipeId)).run();

        if (ingredientsToBuy.length === 0) return;
        const scaleToPortions = (amount: number | null) =>
            amount === null ? null : (amount * portions) / recipe.portions;
        tx.insert(shoppingItems)
            .values(
                ingredientsToBuy.map((ingredient) => ({
                    recipeId,
                    ingredientId: ingredient.id,
                    name: ingredient.name,
                    amount: scaleToPortions(ingredient.amount),
                    amountMax: scaleToPortions(ingredient.amountMax),
                    unit: ingredient.unit,
                    checked: checkedIngredientIds.has(ingredient.id),
                    createdAt: now,
                })),
            )
            .run();
    });
}

export function insertOwnItem(name: string) {
    db.insert(shoppingItems).values({ name, createdAt: new Date().toISOString() }).run();
}

export function setItemsChecked(itemIds: number[], checked: boolean) {
    if (itemIds.length === 0) return;
    db.update(shoppingItems).set({ checked }).where(inArray(shoppingItems.id, itemIds)).run();
}

export function removeRecipeFromList(recipeId: number) {
    db.delete(shoppingRecipes).where(eq(shoppingRecipes.recipeId, recipeId)).run();
}

export function deleteCheckedItems(): number[] {
    return db.transaction((tx) => {
        tx.delete(shoppingItems).where(eq(shoppingItems.checked, true)).run();
        return tx
            .delete(shoppingRecipes)
            .where(
                notExists(tx.select().from(shoppingItems).where(eq(shoppingItems.recipeId, shoppingRecipes.recipeId))),
            )
            .returning({ recipeId: shoppingRecipes.recipeId })
            .all()
            .map((dropped) => dropped.recipeId);
    });
}

export async function getShoppingList(): Promise<{ recipes: ShoppingListRecipe[]; items: ShoppingItem[] }> {
    const listedRecipes = await db
        .select({ recipeId: shoppingRecipes.recipeId, name: recipes.name, portions: shoppingRecipes.portions })
        .from(shoppingRecipes)
        .innerJoin(recipes, eq(recipes.id, shoppingRecipes.recipeId))
        .orderBy(asc(shoppingRecipes.addedAt));
    const items = await db.select().from(shoppingItems).orderBy(asc(shoppingItems.id));
    return { recipes: listedRecipes, items };
}

export async function getShoppingEntry(recipeId: number): Promise<ShoppingEntry | null> {
    const row = await db
        .select({ portions: shoppingRecipes.portions, skippedIngredientIds: shoppingRecipes.skippedIngredientIds })
        .from(shoppingRecipes)
        .where(eq(shoppingRecipes.recipeId, recipeId))
        .get();
    return row ?? null;
}
