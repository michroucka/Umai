import { asc } from "drizzle-orm";
import { db } from "@/db";
import { ingredients } from "@/db/schema";

export async function getIngredientNamesByRecipe() {
    const rows = await db
        .select({ recipeId: ingredients.recipeId, name: ingredients.name })
        .from(ingredients)
        .orderBy(asc(ingredients.id));
    const namesByRecipe = new Map<number, string[]>();
    for (const { recipeId, name } of rows) {
        const names = namesByRecipe.get(recipeId);
        if (names) names.push(name);
        else namesByRecipe.set(recipeId, [name]);
    }
    return namesByRecipe;
}
