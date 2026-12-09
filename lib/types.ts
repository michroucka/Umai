import { InferSelectModel } from "drizzle-orm";
import { recipes, ingredients, steps, shoppingItems } from "@/db/schema";
import type { CookNote } from "@/lib/recipes/cooks";

export type Recipe = InferSelectModel<typeof recipes>;
export type Ingredient = InferSelectModel<typeof ingredients>;
export type Step = InferSelectModel<typeof steps>;
export type ShoppingItem = InferSelectModel<typeof shoppingItems>;
export type ShoppingListRecipe = { recipeId: number; name: string; portions: number };
export type ShoppingEntry = { portions: number; skippedIngredientIds: number[] };

export type RecipeWithDetails = Recipe & {
    ingredients: Ingredient[];
    steps: Step[];
    tags: string[];
    lastCookedAt: string | null;
    cookNotes: CookNote[];
};

export type RecipeWithTags = Recipe & { tags: string[]; ingredientNames: string[] };
