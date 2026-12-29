import { DoneStrike } from "@/components/brand/chopsticks";
import { Ingredient } from "@/lib/types";
import { cn } from "@/lib/utils";
import { scaledQuantity } from "@/lib/recipes/ingredient-quantity";
import { amountColumnClass } from "@/components/recipes/recipe-ingredient-list";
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
                const isInCurrentStep = highlightedIds.has(ingredient.id);
                return (
                    <li key={ingredient.id}>
                        <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            onClick={() => onToggle(ingredient.id)}
                            className="relative isolate flex min-h-12 w-full items-baseline gap-3 py-3 text-left text-[1.2rem] leading-tight font-semibold focus-visible:outline-3 focus-visible:outline-ring"
                        >
                            <span className={amountColumnClass(ingredient.unit)}>
                                {scaledQuantity(ingredient, portionsFactor)}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span
                                    className={cn(
                                        "relative inline-block max-w-full wrap-break-word",
                                        isInCurrentStep && !isChecked && "-mx-2 rounded-lg bg-yuzu px-2 py-0.5",
                                    )}
                                >
                                    <DoneStrike
                                        done={isChecked}
                                        className="top-1/2 -left-[calc(6.5rem+var(--sheet-x))] w-[calc(100%+6.5rem+var(--sheet-x)+0.75rem)] -translate-y-1/2"
                                    />
                                    {ingredient.name}
                                </span>
                                {ingredient.note && (
                                    <span className="mt-0.5 block text-[.95rem] leading-snug font-normal text-muted-foreground">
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
