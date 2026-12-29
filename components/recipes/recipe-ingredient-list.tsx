import type { CSSProperties } from "react";
import { DoneStrike } from "@/components/brand/chopsticks";
import { Ingredient } from "@/lib/types";
import { scaledAmountMax } from "@/lib/recipes/ingredient-quantity";
import { longestWordWidth } from "@/lib/recipes/longest-word-width";
import { cn } from "@/lib/utils";
import { ScalableText } from "@/components/recipes/scalable-text";
import { ConvertibleAmount } from "@/components/recipes/convertible-amount";

export function IngredientAmount({
    ingredient,
    portionsFactor,
    className,
}: {
    ingredient: Ingredient;
    portionsFactor: number;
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
        />
    );
}

const LONG_UNIT_LENGTH = 5;

/**
 * The amount column of an ingredient row. A unit must not break inside a word, so long units are smaller and the longest
 * ones ("stroužků") shrink until they fit the column (5.75rem, less a margin because longestWordWidth is an estimate).
 */
export function amountColumnProps(unit: string) {
    return {
        className: cn(
            "w-23 shrink-0 font-display wrap-break-word",
            unit.length > LONG_UNIT_LENGTH
                ? "text-[clamp(.75rem,calc(5rem/var(--longest-word)),.95rem)]"
                : "text-[1.15rem]",
            "leading-tight",
        ),
        style: { "--longest-word": longestWordWidth(unit) } as CSSProperties,
    };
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
        <>
            <ul>
                {ingredients.map((ingredient) => {
                    const isChecked = prepChecks?.checkedIds.has(ingredient.id) ?? false;
                    return (
                        <li
                            key={ingredient.id}
                            data-prepared={isChecked}
                            className="relative isolate flex min-h-12 items-baseline gap-3 py-3 text-[1.2rem] leading-tight font-semibold"
                        >
                            <span {...amountColumnProps(ingredient.unit)}>
                                <IngredientAmount
                                    ingredient={ingredient}
                                    portionsFactor={portionsFactor}
                                    className="leading-normal [&:is(button)]:relative [&:is(button)]:z-10"
                                />
                            </span>
                            <div className="min-w-0 flex-1">
                                <span className="relative inline-block max-w-full wrap-break-word">
                                    {/* Starts at the edge of the sheet, across the amount column and its gap. */}
                                    <DoneStrike
                                        done={isChecked}
                                        className="top-1/2 -left-[calc(6.5rem+var(--sheet-x))] w-[calc(100%+6.5rem+var(--sheet-x)+0.75rem)] -translate-y-1/2"
                                    />
                                    {ingredient.name}
                                </span>
                                {ingredient.note && (
                                    <p className="mt-0.5 text-[.95rem] leading-snug font-normal text-muted-foreground *:[button]:relative *:[button]:z-10">
                                        <ScalableText text={ingredient.note} factor={portionsFactor} />
                                    </p>
                                )}
                            </div>
                            {/* Covers the whole row; the amounts that open a conversion sit above it. */}
                            {prepChecks && (
                                <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={isChecked}
                                    aria-label={`Nachystáno: ${ingredient.name}`}
                                    onClick={() => prepChecks.onToggle(ingredient.id)}
                                    className="absolute inset-0 rounded-xl focus-visible:outline-3 focus-visible:outline-ring"
                                />
                            )}
                        </li>
                    );
                })}
            </ul>
            {prepChecks && hasCheckedIngredient && (
                <button
                    type="button"
                    onClick={prepChecks.onClear}
                    className="mt-1 min-h-11 font-bold text-leaf underline underline-offset-4"
                >
                    Odškrtnout vše
                </button>
            )}
        </>
    );
}
