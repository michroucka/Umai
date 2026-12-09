"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireDevice } from "@/lib/auth/session";
import { MAX_PORTIONS, MIN_PORTIONS } from "@/lib/recipes/portions";
import { normalizeOwnItemName } from "@/lib/shopping/own-item-name";
import {
    deleteCheckedItems,
    insertOwnItem,
    putRecipeInList,
    removeRecipeFromList,
    setItemsChecked,
} from "@/lib/shopping/shopping-store";

const skippedIngredientIdsSchema = z.array(z.number().int());

export async function addRecipeToShopping(
    recipeId: number,
    portions: number,
    skippedIngredientIds: number[] = [],
): Promise<void> {
    await requireDevice();
    const skipped = skippedIngredientIdsSchema.parse(skippedIngredientIds);
    putRecipeInList(recipeId, Math.min(MAX_PORTIONS, Math.max(MIN_PORTIONS, portions)), skipped);
    revalidatePath("/shopping");
    revalidatePath(`/recipes/${recipeId}`);
}

export async function addOwnShoppingItem(name: string): Promise<void> {
    await requireDevice();
    const normalizedName = normalizeOwnItemName(name);
    if (!normalizedName) return;
    insertOwnItem(normalizedName);
    revalidatePath("/shopping");
}

export async function setShoppingItemsChecked(itemIds: number[], checked: boolean): Promise<void> {
    await requireDevice();
    setItemsChecked(itemIds, checked);
    revalidatePath("/shopping");
}

export async function removeRecipeFromShopping(recipeId: number): Promise<void> {
    await requireDevice();
    removeRecipeFromList(recipeId);
    revalidatePath("/shopping");
    revalidatePath(`/recipes/${recipeId}`);
}

export async function clearCheckedShoppingItems(): Promise<void> {
    await requireDevice();
    const droppedRecipeIds = deleteCheckedItems();
    revalidatePath("/shopping");
    for (const recipeId of droppedRecipeIds) revalidatePath(`/recipes/${recipeId}`);
}
