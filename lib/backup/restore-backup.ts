import { db } from "@/db";
import { cooks, ingredients, recipes, steps } from "@/db/schema";
import type { Backup } from "@/lib/backup/backup-format";
import { tagKey } from "@/lib/recipes/tag-names";
import { setRecipeTags } from "@/lib/recipes/tags";

export function restoreBackup(backup: Backup): { added: number; skipped: number } {
    return db.transaction((tx) => {
        const existing = tx.select({ name: recipes.name, sourceUrl: recipes.sourceUrl }).from(recipes).all();
        const knownSourceUrls = new Set(existing.flatMap((recipe) => (recipe.sourceUrl ? [recipe.sourceUrl] : [])));
        const knownNameKeys = new Set(existing.map((recipe) => tagKey(recipe.name)));

        let added = 0;
        let skipped = 0;

        for (const backupRecipe of backup.recipes) {
            const isKnown = backupRecipe.sourceUrl
                ? knownSourceUrls.has(backupRecipe.sourceUrl)
                : knownNameKeys.has(tagKey(backupRecipe.name));
            if (isKnown) {
                skipped += 1;
                continue;
            }

            const {
                ingredients: backupIngredients,
                steps: backupSteps,
                tags,
                cooks: backupCooks,
                ...columns
            } = backupRecipe;
            const recipe = tx.insert(recipes).values(columns).returning({ id: recipes.id }).get();

            if (backupIngredients.length > 0) {
                tx.insert(ingredients)
                    .values(backupIngredients.map((ingredient) => ({ ...ingredient, recipeId: recipe.id })))
                    .run();
            }
            if (backupSteps.length > 0) {
                tx.insert(steps)
                    .values(backupSteps.map((step, stepOrder) => ({ ...step, stepOrder, recipeId: recipe.id })))
                    .run();
            }
            if (backupCooks.length > 0) {
                tx.insert(cooks)
                    .values(backupCooks.map((cook) => ({ ...cook, recipeId: recipe.id })))
                    .run();
            }
            setRecipeTags(tx, recipe.id, tags);

            if (backupRecipe.sourceUrl) knownSourceUrls.add(backupRecipe.sourceUrl);
            knownNameKeys.add(tagKey(backupRecipe.name));
            added += 1;
        }

        return { added, skipped };
    });
}
