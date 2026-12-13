import type { Ingredient } from "@/lib/types";
import { formatQuantityRange } from "@/lib/recipes/quantity";

export function scaledAmountMax(ingredient: Ingredient, portionsFactor: number): number | null {
    return ingredient.amountMax == null ? null : ingredient.amountMax * portionsFactor;
}

export function scaledQuantity(ingredient: Ingredient, portionsFactor: number): string {
    if (!ingredient.amount) return ingredient.unit;
    return formatQuantityRange(
        ingredient.amount * portionsFactor,
        scaledAmountMax(ingredient, portionsFactor),
        ingredient.unit,
    );
}
