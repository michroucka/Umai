import type { RecipeWithDetails } from "@/lib/types";
import { formatQuantity } from "@/lib/recipes/quantity";
import { scaledQuantity } from "@/lib/recipes/ingredient-quantity";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { formatPrepTime, parseScalable, pluralize } from "@/lib/utils";

type ShareableRecipe = Pick<
    RecipeWithDetails,
    "name" | "portions" | "prepTime" | "sourceUrl" | "ingredients" | "steps"
>;

export function formatPortions(portions: number): string {
    return `${portions} ${pluralize(portions, PORTIONS_PLURAL_FORMS)}`;
}

export function scaledPlainText(text: string, portionsFactor: number): string {
    return parseScalable(text)
        .map((segment) =>
            segment.type === "text" ? segment.value : formatQuantity(segment.value * portionsFactor, segment.unit),
        )
        .join("");
}

// The asterisks make the name bold in WhatsApp and Messenger; they stay to the name so a plain SMS reads fine.
export function buildRecipeShareText(recipe: ShareableRecipe, portions: number): string {
    const portionsFactor = portions / recipe.portions;
    const meta = [formatPortions(portions), recipe.prepTime ? formatPrepTime(recipe.prepTime) : null].filter(Boolean);

    const ingredientLines = recipe.ingredients.map((ingredient) => {
        const quantity = scaledQuantity(ingredient, portionsFactor);
        const line = [quantity, ingredient.name].filter(Boolean).join(" ");
        return ingredient.note ? `• ${line} – ${scaledPlainText(ingredient.note, portionsFactor)}` : `• ${line}`;
    });
    const stepLines = recipe.steps.map(
        (step, index) => `${index + 1}. ${scaledPlainText(step.content, portionsFactor).trim()}`,
    );

    const sections = [`*${recipe.name.trim()}* (${meta.join(", ")})`];
    if (ingredientLines.length > 0) sections.push(["Suroviny:", ...ingredientLines].join("\n"));
    if (stepLines.length > 0) sections.push(["Postup:", ...stepLines].join("\n"));
    if (recipe.sourceUrl) sections.push(`Zdroj: ${recipe.sourceUrl}`);
    return sections.join("\n\n");
}
