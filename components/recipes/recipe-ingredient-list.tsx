import { Ingredient } from "@/lib/types";
import { formatQuantity } from "@/lib/recipes/quantity";
import { ScalableText } from "@/components/recipes/scalable-text";
import { ConvertibleAmount } from "@/components/recipes/convertible-amount";

export function scaledQuantity(ingredient: Ingredient, portionsFactor: number): string {
    if (!ingredient.amount) return ingredient.unit;
    return formatQuantity(ingredient.amount * portionsFactor, ingredient.unit);
}

export function IngredientAmount({
    ingredient,
    portionsFactor,
    shouldIgnoreTap,
}: {
    ingredient: Ingredient;
    portionsFactor: number;
    shouldIgnoreTap?: () => boolean;
}) {
    if (!ingredient.amount) return ingredient.unit;
    return (
        <ConvertibleAmount
            amount={ingredient.amount * portionsFactor}
            unit={ingredient.unit}
            ingredientText={ingredient.name}
            shouldIgnoreTap={shouldIgnoreTap}
        />
    );
}

export function RecipeIngredientList({
    ingredients,
    portionsFactor,
}: {
    ingredients: Ingredient[];
    portionsFactor: number;
}) {
    return (
        <section>
            <h2 className="font-serif text-[1.5625rem] mt-7 mb-3">Suroviny</h2>
            <ul>
                {ingredients.map((ingredient) => (
                    <li
                        key={ingredient.id}
                        className="flex items-center gap-3.5 py-3.25 border-b border-line last:border-b-0"
                    >
                        <span className="w-23 shrink-0 font-bold tabular-nums wrap-break-word">
                            <IngredientAmount ingredient={ingredient} portionsFactor={portionsFactor} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <span>{ingredient.name}</span>
                            {ingredient.note && (
                                <p className="text-[.8rem] text-rice-dim">
                                    <ScalableText text={ingredient.note} factor={portionsFactor} />
                                </p>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}
