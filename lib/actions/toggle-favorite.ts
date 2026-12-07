"use server";

import { requireDevice } from "@/lib/auth/session";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function toggleFavorite(recipeId: number, favorite: boolean): Promise<void> {
    await requireDevice();
    await db.update(recipes).set({ favorite }).where(eq(recipes.id, recipeId));
    revalidatePath("/");
    revalidatePath(`/recipes/${recipeId}`);
}
