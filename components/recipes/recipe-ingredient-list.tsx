import { Ingredient } from "@/lib/types";
import { formatAmount } from "@/lib/utils";
import { ScalableText } from "@/components/recipes/scalable-text";

export function scaledQuantity(ingredient: Ingredient, portionsFactor: number): string {
    const amount = ingredient.amount ? formatAmount(ingredient.amount * portionsFactor) : null;
    return [amount, ingredient.unit].filter(Boolean).join(" ");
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
                            {scaledQuantity(ingredient, portionsFactor)}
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
