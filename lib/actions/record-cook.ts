"use server";

import { revalidatePath } from "next/cache";
import { requireDevice } from "@/lib/auth/session";
import { insertCook } from "@/lib/recipes/cooks";

export async function recordCook(recipeId: number) {
    await requireDevice();
    const cookId = insertCook(recipeId);
    revalidatePath("/");
    revalidatePath(`/recipes/${recipeId}`);
    return cookId;
}
