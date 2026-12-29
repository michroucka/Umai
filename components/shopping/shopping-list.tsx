"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useRef, useTransition } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";
import {
    addOwnShoppingItem,
    clearCheckedShoppingItems,
    removeRecipeFromShopping,
    setShoppingItemsChecked,
} from "@/lib/actions/shopping";
import { mergeShoppingItems, type ShoppingRow } from "@/lib/shopping/merge-items";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { OwnItemForm } from "@/components/shopping/own-item-form";
import { cn, pluralize } from "@/lib/utils";
import type { ShoppingItem, ShoppingListRecipe } from "@/lib/types";

type OptimisticChange = { type: "check"; itemIds: number[]; checked: boolean } | { type: "add"; item: ShoppingItem };

function applyChange(items: ShoppingItem[], change: OptimisticChange): ShoppingItem[] {
    if (change.type === "add") return [...items, change.item];
    const changedIds = new Set(change.itemIds);
    return items.map((item) => (changedIds.has(item.id) ? { ...item, checked: change.checked } : item));
}

export function ShoppingList({ recipes, items }: { recipes: ShoppingListRecipe[]; items: ShoppingItem[] }) {
    const [optimisticItems, applyOptimisticChange] = useOptimistic(items, applyChange);
    const [isPending, startPendingTransition] = useTransition();
    const nextTemporaryId = useRef(-1);

    const rows = mergeShoppingItems(optimisticItems, recipes);
    const hasCheckedRow = rows.some((row) => row.checked);

    function toggleRow(row: ShoppingRow) {
        const isUnsavedOwnItem = row.itemIds.some((id) => id < 0);
        if (isUnsavedOwnItem) return;
        startTransition(async () => {
            try {
                applyOptimisticChange({ type: "check", itemIds: row.itemIds, checked: !row.checked });
                await setShoppingItemsChecked(row.itemIds, !row.checked);
            } catch (error) {
                console.error(error);
            }
        });
    }

    function addOwnItem(name: string) {
        const temporaryItem: ShoppingItem = {
            id: nextTemporaryId.current--,
            recipeId: null,
            ingredientId: null,
            name,
            amount: null,
            amountMax: null,
            unit: null,
            checked: false,
            createdAt: new Date().toISOString(),
        };
        startTransition(async () => {
            try {
                applyOptimisticChange({ type: "add", item: temporaryItem });
                await addOwnShoppingItem(name);
            } catch (error) {
                console.error(error);
            }
        });
    }

    function removeRecipe(recipeId: number) {
        startPendingTransition(async () => {
            try {
                await removeRecipeFromShopping(recipeId);
            } catch (error) {
                console.error(error);
            }
        });
    }

    function clearChecked() {
        startPendingTransition(async () => {
            try {
                await clearCheckedShoppingItems();
            } catch (error) {
                console.error(error);
            }
        });
    }

    return (
        <div className="mt-5 flex flex-col gap-7">
            <OwnItemForm onAdd={addOwnItem} />

            {recipes.length > 0 && (
                <section>
                    <h2 className="font-bold tracking-tight text-[1.35rem] mb-2">Recepty</h2>
                    <ul>
                        {recipes.map((recipe) => (
                            <li
                                key={recipe.recipeId}
                                className="flex items-center gap-3 py-1.5 border-b border-line last:border-b-0"
                            >
                                <div className="flex-1 min-w-0">
                                    <Link href={`/recipes/${recipe.recipeId}`} className="font-bold">
                                        {recipe.name}
                                    </Link>
                                    <p className="text-[.8rem] text-rice-dim">
                                        {recipe.portions} {pluralize(recipe.portions, PORTIONS_PLURAL_FORMS)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    aria-label={`Odebrat ${recipe.name} z nákupu`}
                                    disabled={isPending}
                                    onClick={() => removeRecipe(recipe.recipeId)}
                                    className="-mr-2.25 grid size-11 shrink-0 place-items-center text-rice-dim disabled:opacity-45"
                                >
                                    <IconX className="size-5" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {rows.length > 0 && (
                <section>
                    <ul>
                        {rows.map((row) => (
                            <li key={row.key} className="border-b border-line last:border-b-0">
                                <ShoppingRowButton row={row} onToggle={() => toggleRow(row)} />
                            </li>
                        ))}
                    </ul>
                    {hasCheckedRow && (
                        <div className="mt-3 flex justify-end">
                            <button
                                type="button"
                                disabled={isPending}
                                onClick={clearChecked}
                                className="-mr-2 min-h-11 px-2 text-sm text-rice-dim disabled:opacity-45"
                            >
                                Smazat odškrtnuté
                            </button>
                        </div>
                    )}
                </section>
            )}

            {rows.length === 0 && recipes.length === 0 && (
                <div className="text-center py-14 px-3 text-rice-dim">
                    <h2 className="font-bold tracking-tight text-rice text-[1.35rem] mb-1.5">Seznam je prázdný</h2>
                    <p>Přidej položku nahoře nebo recept tlačítkem Do nákupu v jeho detailu.</p>
                </div>
            )}
        </div>
    );
}

function ShoppingRowButton({ row, onToggle }: { row: ShoppingRow; onToggle: () => void }) {
    const checkedTextClass = row.checked && "line-through decoration-rice-dim opacity-45";
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={row.checked}
            onClick={onToggle}
            className="flex w-full items-center gap-3.5 py-3.25 text-left"
        >
            <span
                aria-hidden="true"
                className={cn(
                    "grid size-6.5 shrink-0 place-items-center rounded-full border-2 border-line transition-[background-color,border-color] duration-250",
                    row.checked && "border-nori-light bg-nori-light",
                )}
            >
                <IconCheck
                    className={cn(
                        "size-3.75 stroke-3 text-ink transition-transform duration-300 ease-spring",
                        row.checked ? "scale-100" : "scale-0",
                    )}
                />
            </span>
            <span className="flex-1 min-w-0">
                <span className={cn("block transition-opacity duration-300", checkedTextClass)}>
                    {row.name}
                    {row.quantity && (
                        <span className="ml-2 font-bold tabular-nums whitespace-nowrap">{row.quantity}</span>
                    )}
                </span>
                {row.recipeNames.length > 0 && (
                    <span
                        className={cn(
                            "block text-[.8rem] text-rice-dim transition-opacity duration-300",
                            row.checked && "opacity-45",
                        )}
                    >
                        {row.recipeNames.join(", ")}
                    </span>
                )}
            </span>
        </button>
    );
}
