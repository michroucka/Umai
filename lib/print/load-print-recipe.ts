import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { getRecipeDetails } from "@/lib/actions/get-recipe-details";
import type { RecipeWithDetails } from "@/lib/types";

/** Callers check the device first; the print page and its PDF both start from this. */
export async function loadPrintRecipe(id: string): Promise<RecipeWithDetails | null> {
    const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, Number(id)) });
    if (!recipe) return null;
    return { ...recipe, ...(await getRecipeDetails(recipe.id)) };
}
