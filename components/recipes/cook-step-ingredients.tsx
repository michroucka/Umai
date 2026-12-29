import { Ingredient } from "@/lib/types";
import { IngredientAmount } from "@/components/recipes/recipe-ingredient-list";
import { cn } from "@/lib/utils";

export function CookStepIngredients({
    ingredients,
    portionsFactor,
    className,
    headingClassName,
    emptyMessage,
}: {
    ingredients: Ingredient[];
    portionsFactor: number;
    className?: string;
    headingClassName?: string;
    emptyMessage?: string;
}) {
    return (
        <section className={className}>
            <h3 className={cn("mb-1 text-[1.25rem] leading-tight font-extrabold text-leaf", headingClassName)}>
                V tomto kroku
            </h3>
            {ingredients.length === 0 ? (
                <p className="text-[1.05rem]">{emptyMessage}</p>
            ) : (
                <ul>
                    {ingredients.map((ingredient) => (
                        <li
                            key={ingredient.id}
                            className="flex min-h-11.5 items-center justify-between gap-3 py-1 text-[1.25rem] leading-tight font-semibold"
                        >
                            <span className="min-w-0 wrap-break-word">{ingredient.name}</span>
                            <span className="shrink-0 font-display text-[1.2rem] leading-tight">
                                <IngredientAmount ingredient={ingredient} portionsFactor={portionsFactor} />
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
