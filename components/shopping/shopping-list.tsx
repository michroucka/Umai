"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useRef, useTransition } from "react";
import { IconX } from "@tabler/icons-react";
import { DoneStrike } from "@/components/brand/chopsticks";
import { PageSheet } from "@/components/layout/page-sheet";
import { Button } from "@/components/ui/button";
import {
    addOwnShoppingItem,
    clearCheckedShoppingItems,
    removeRecipeFromShopping,
    setShoppingItemsChecked,
} from "@/lib/actions/shopping";
import { mergeShoppingItems, type ShoppingRow } from "@/lib/shopping/merge-items";
import { groupShoppingRows } from "@/lib/shopping/group-rows";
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
    const { own, byRecipe, shared } = groupShoppingRows(rows, recipes, optimisticItems);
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
        <>
            <OwnItemForm onAdd={addOwnItem} />

            <PageSheet className="pt-4">
                <div className="flex w-full max-w-[680px] flex-col gap-5">
                    {own.length > 0 && <ShoppingRows rows={own} onToggle={toggleRow} />}

                    {byRecipe.map(({ recipe, rows: recipeRows }) => (
                        <section key={recipe.recipeId}>
                            <div className="flex items-center gap-3">
                                <h2 className="min-w-0 flex-1 text-[1.2rem] leading-tight font-extrabold text-leaf wrap-break-word">
                                    <Link href={`/recipes/${recipe.recipeId}`}>{recipe.name}</Link>
                                </h2>
                                <span className="shrink-0">
                                    {recipe.portions} {pluralize(recipe.portions, PORTIONS_PLURAL_FORMS)}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Odebrat ${recipe.name} z nákupu`}
                                    disabled={isPending}
                                    onClick={() => removeRecipe(recipe.recipeId)}
                                    className="-mr-3 -ml-2 grid size-11 shrink-0 place-items-center disabled:opacity-45"
                                >
                                    <IconX className="size-5" />
                                </button>
                            </div>
                            <ShoppingRows rows={recipeRows} onToggle={toggleRow} />
                        </section>
                    ))}

                    {shared.length > 0 && (
                        <section>
                            <h2 className="flex min-h-11 items-center text-[1.2rem] leading-tight font-extrabold text-leaf">
                                Do víc receptů
                            </h2>
                            <ShoppingRows rows={shared} onToggle={toggleRow} showRecipeNames />
                        </section>
                    )}

                    {hasCheckedRow && (
                        <Button variant="field" disabled={isPending} onClick={clearChecked} className="mt-1 self-start">
                            Smazat odškrtnuté
                        </Button>
                    )}

                    {rows.length === 0 && recipes.length === 0 && (
                        <div className="py-10">
                            <h2 className="mb-2 font-display text-[1.6rem] leading-[1.2]">Seznam je prázdný</h2>
                            <p className="text-[1.05rem]">
                                Přidej položku nahoře nebo recept tlačítkem Do nákupu v jeho detailu.
                            </p>
                        </div>
                    )}
                </div>
            </PageSheet>
        </>
    );
}

function ShoppingRows({
    rows,
    onToggle,
    showRecipeNames = false,
}: {
    rows: ShoppingRow[];
    onToggle: (row: ShoppingRow) => void;
    showRecipeNames?: boolean;
}) {
    return (
        <ul>
            {rows.map((row) => (
                <li key={row.key}>
                    <button
                        type="button"
                        role="checkbox"
                        aria-checked={row.checked}
                        onClick={() => onToggle(row)}
                        className="relative isolate flex min-h-13 w-full items-center gap-3 py-1.5 text-left text-[1.3rem] leading-tight font-bold focus-visible:outline-3 focus-visible:outline-ring"
                    >
                        <span className="min-w-0 flex-1">
                            <span className="relative inline-block max-w-full wrap-break-word">
                                <DoneStrike
                                    done={row.checked}
                                    className="top-1/2 -left-(--sheet-x) w-[calc(100%+var(--sheet-x)+1.75rem)] -translate-y-1/2"
                                />
                                {row.name}
                            </span>
                            {row.recipeNames.length > 0 && (
                                <span
                                    className={cn(
                                        "block text-[.95rem] leading-snug font-normal",
                                        !showRecipeNames && "sr-only",
                                    )}
                                >
                                    {row.recipeNames.join(", ")}
                                </span>
                            )}
                        </span>
                        {row.quantity && (
                            <span className="shrink-0 font-display text-[1.25rem] leading-tight">{row.quantity}</span>
                        )}
                    </button>
                </li>
            ))}
        </ul>
    );
}
