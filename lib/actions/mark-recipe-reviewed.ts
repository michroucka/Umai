"use server";

import { revalidatePath } from "next/cache";
import { requireDevice } from "@/lib/auth/session";
import { markRecipeReviewed } from "@/lib/recipes/review";

export async function markRecipeReviewedAction(recipeId: number) {
    await requireDevice();
    await markRecipeReviewed(recipeId);
    revalidatePath("/");
}
