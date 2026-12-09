import { IconCheck } from "@tabler/icons-react";
import { Ingredient } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatQuantityRange } from "@/lib/recipes/quantity";
import { ScalableText } from "@/components/recipes/scalable-text";
import { ConvertibleAmount } from "@/components/recipes/convertible-amount";

export function scaledQuantity(ingredient: Ingredient, portionsFactor: number): string {
    if (!ingredient.amount) return ingredient.unit;
    return formatQuantityRange(
        ingredient.amount * portionsFactor,
        scaledAmountMax(ingredient, portionsFactor),
        ingredient.unit,
    );
}

function scaledAmountMax(ingredient: Ingredient, portionsFactor: number): number | null {
    return ingredient.amountMax == null ? null : ingredient.amountMax * portionsFactor;
}

export function IngredientAmount({
    ingredient,
    portionsFactor,
    shouldIgnoreTap,
    className,
}: {
    ingredient: Ingredient;
    portionsFactor: number;
    shouldIgnoreTap?: () => boolean;
    className?: string;
}) {
    if (!ingredient.amount) return <span className={className}>{ingredient.unit}</span>;
    return (
        <ConvertibleAmount
            className={className}
            amount={ingredient.amount * portionsFactor}
            amountMax={scaledAmountMax(ingredient, portionsFactor)}
            unit={ingredient.unit}
            ingredientText={ingredient.name}
            shouldIgnoreTap={shouldIgnoreTap}
        />
    );
}

export interface PrepChecks {
    checkedIds: ReadonlySet<number>;
    onToggle: (ingredientId: number) => void;
    onClear: () => void;
}

export function RecipeIngredientList({
    ingredients,
    portionsFactor,
    prepChecks,
}: {
    ingredients: Ingredient[];
    portionsFactor: number;
    prepChecks?: PrepChecks;
}) {
    const hasCheckedIngredient = ingredients.some((ingredient) => prepChecks?.checkedIds.has(ingredient.id));

    return (
        <section>
            <div className="mt-7 mb-3 flex items-baseline justify-between">
                <h2 className="font-serif text-[1.5625rem]">Suroviny</h2>
                {prepChecks && hasCheckedIngredient && (
                    <button
                        type="button"
                        onClick={prepChecks.onClear}
                        className="-my-3 -mr-2 min-h-11 px-2 text-sm text-rice-dim"
                    >
                        Odškrtnout vše
                    </button>
                )}
            </div>
            <ul>
                {ingredients.map((ingredient) => {
                    const isChecked = prepChecks?.checkedIds.has(ingredient.id) ?? false;
                    const checkedDecorationClass = isChecked && "line-through decoration-rice-dim";
                    const checkedTextClass = isChecked && "opacity-45";
                    return (
                        <li
                            key={ingredient.id}
                            className="flex items-center gap-3.5 py-3.25 border-b border-line last:border-b-0"
                        >
                            {prepChecks && (
                                <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={isChecked}
                                    aria-label={`Nachystáno: ${ingredient.name}`}
                                    onClick={() => prepChecks.onToggle(ingredient.id)}
                                    className="-mx-2.25 -my-2 grid size-11 shrink-0 place-items-center"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            "grid size-6.5 place-items-center rounded-full border-2 border-line transition-[background-color,border-color] duration-250",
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
                                </button>
                            )}
                            <span
                                className={cn(
                                    "w-23 shrink-0 font-bold tabular-nums wrap-break-word transition-opacity duration-300",
                                    checkedTextClass,
                                )}
                            >
                                <IngredientAmount
                                    ingredient={ingredient}
                                    portionsFactor={portionsFactor}
                                    className={checkedDecorationClass || undefined}
                                />
                            </span>
                            <div className="flex-1 min-w-0">
                                <span
                                    className={cn(
                                        "transition-opacity duration-300",
                                        checkedDecorationClass,
                                        checkedTextClass,
                                    )}
                                >
                                    {ingredient.name}
                                </span>
                                {ingredient.note && (
                                    <p className="text-[.8rem] text-rice-dim">
                                        <ScalableText text={ingredient.note} factor={portionsFactor} />
                                    </p>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
