"use server";

import { db } from "@/db";
import { recipes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireDevice } from "@/lib/auth/session";
import { deleteUnusedTags } from "@/lib/recipes/tags";

export async function deleteRecipe(recipeId: number) {
    await requireDevice();
    db.transaction((tx) => {
        tx.delete(recipes).where(eq(recipes.id, recipeId)).run();
        deleteUnusedTags(tx);
    });
    revalidatePath("/");
}
