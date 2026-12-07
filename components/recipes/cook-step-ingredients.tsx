import { Ingredient } from "@/lib/types";
import { cn } from "@/lib/utils";
import { IngredientAmount } from "@/components/recipes/recipe-ingredient-list";

export function CookStepIngredients({
    ingredients,
    portionsFactor,
    className,
    itemClassName,
    emptyMessage,
    shouldIgnoreTap,
}: {
    ingredients: Ingredient[];
    portionsFactor: number;
    className?: string;
    itemClassName?: string;
    emptyMessage?: string;
    shouldIgnoreTap?: () => boolean;
}) {
    return (
        <section className={className}>
            <h3 className="text-[.8rem] font-medium uppercase tracking-widest text-rice-dim">V tomto kroku</h3>
            {ingredients.length === 0 ? (
                <p className="mt-2 text-[.9rem] text-rice-dim">{emptyMessage}</p>
            ) : (
                <ul className="mt-2 grid gap-2">
                    {ingredients.map((ingredient) => (
                        <li
                            key={ingredient.id}
                            className={cn(
                                "flex justify-between gap-3 rounded-[14px] px-3.5 py-3 text-[1.05rem]",
                                itemClassName,
                            )}
                        >
                            <span>{ingredient.name}</span>
                            <b className="tabular-nums">
                                <IngredientAmount
                                    ingredient={ingredient}
                                    portionsFactor={portionsFactor}
                                    shouldIgnoreTap={shouldIgnoreTap}
                                />
                            </b>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
