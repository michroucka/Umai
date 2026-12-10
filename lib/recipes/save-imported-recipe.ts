import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";
import type { ImportedRecipe } from "@/lib/import/claude-import";
import { normalizeAmountMax } from "@/lib/recipes/amount-range";
import { MAX_PORTIONS, MIN_PORTIONS } from "@/lib/recipes/portions";
import { setRecipeTags } from "@/lib/recipes/tags";

export async function saveImportedRecipe(
    recipe: ImportedRecipe,
    options: { sourceUrl: string; image: string | null },
): Promise<number> {
    return db.transaction((tx) => {
        const saved = tx
            .insert(recipes)
            .values({
                name: recipe.name,
                description: null,
                date: new Date().toISOString(),
                prepTime: recipe.prepTimeMinutes ? Math.round(recipe.prepTimeMinutes) : null,
                image: options.image,
                portions: Math.min(MAX_PORTIONS, Math.max(MIN_PORTIONS, Math.round(recipe.portions))),
                sourceUrl: options.sourceUrl,
                needsReview: true,
            })
            .returning()
            .get();

        const savedIngredients = recipe.ingredients.filter((i) => i.name.trim() !== "");
        if (savedIngredients.length > 0) {
            tx.insert(ingredients)
                .values(
                    savedIngredients.map((i) => ({
                        recipeId: saved.id,
                        name: i.name,
                        note: i.note || null,
                        amount: i.amount || null,
                        amountMax: normalizeAmountMax(i.amount, i.amountMax),
                        unit: i.unit,
                    })),
                )
                .run();
        }

        const savedSteps = recipe.steps.filter((content) => content.trim() !== "");
        if (savedSteps.length > 0) {
            tx.insert(steps)
                .values(savedSteps.map((content, stepOrder) => ({ recipeId: saved.id, stepOrder, content })))
                .run();
        }

        setRecipeTags(tx, saved.id, recipe.tags);
        return saved.id;
    });
}
