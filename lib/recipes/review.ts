import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recipes } from "@/db/schema";

export async function markRecipeReviewed(recipeId: number): Promise<void> {
    await db.update(recipes).set({ needsReview: false }).where(eq(recipes.id, recipeId));
}
