import { IconCheck } from "@tabler/icons-react";
import { Ingredient } from "@/lib/types";
import { cn } from "@/lib/utils";
import { scaledQuantity } from "@/components/recipes/recipe-ingredient-list";
import { ScalableText } from "@/components/recipes/scalable-text";

export function CookIngredientChecklist({
    ingredients,
    portionsFactor,
    checkedIds,
    highlightedIds = new Set(),
    onToggle,
}: {
    ingredients: Ingredient[];
    portionsFactor: number;
    checkedIds: ReadonlySet<number>;
    highlightedIds?: ReadonlySet<number>;
    onToggle: (ingredientId: number) => void;
}) {
    return (
        <ul>
            {ingredients.map((ingredient) => {
                const isChecked = checkedIds.has(ingredient.id);
                return (
                    <li key={ingredient.id} className="border-b border-line last:border-b-0">
                        <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            onClick={() => onToggle(ingredient.id)}
                            className="flex w-full items-center gap-3.5 py-3.25 text-left"
                        >
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "grid size-6.5 shrink-0 place-items-center rounded-full border-2 border-line transition-[background-color,border-color] duration-250",
                                    isChecked && "border-nori-light bg-nori-light",
                                )}
                            >
                                <IconCheck
                                    className={cn(
                                        "size-3.75 stroke-3 text-ink transition-transform duration-300 ease-spring",
                                        isChecked ? "scale-100" : "scale-0",
                                    )}
                                />
                            </span>
                            <span
                                className={cn(
                                    "w-26 shrink-0 font-bold tabular-nums wrap-break-word transition-opacity duration-300",
                                    isChecked && "line-through decoration-rice-dim opacity-45",
                                )}
                            >
                                {scaledQuantity(ingredient, portionsFactor)}
                            </span>
                            <span
                                className={cn(
                                    "min-w-0 flex-1 transition-opacity duration-300",
                                    highlightedIds.has(ingredient.id) && "text-yuzu",
                                    isChecked && "line-through decoration-rice-dim opacity-45",
                                )}
                            >
                                {ingredient.name}
                                {ingredient.note && (
                                    <span className="block text-[.8rem] text-rice-dim">
                                        <ScalableText
                                            text={ingredient.note}
                                            factor={portionsFactor}
                                            convertAmounts={false}
                                        />
                                    </span>
                                )}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
