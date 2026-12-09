"use client";

import { type ReactNode, useTransition } from "react";
import { IconCheck, IconShoppingCart, IconShoppingCartCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { addRecipeToShopping } from "@/lib/actions/shopping";
import { shoppingButtonState, skippedIdsToSend } from "@/lib/shopping/shopping-button-state";
import type { ShoppingEntry } from "@/lib/types";

const LABELS = {
    add: "Do nákupu",
    inList: "V nákupu",
    update: "Upravit nákup",
    allPrepared: "Vše mám",
} as const;

// The icon sits above the label and the width is fixed, so "Vařit" beside it stays the wider button
// on a 375 px phone and does not jump when the label changes.
export function ShoppingButton({
    recipeId,
    portions,
    ingredientIds,
    preparedIds,
    shoppingEntry,
}: {
    recipeId: number;
    portions: number;
    ingredientIds: number[];
    preparedIds: ReadonlySet<number>;
    shoppingEntry: ShoppingEntry | null;
}): ReactNode {
    const [isPending, startTransition] = useTransition();
    const state = shoppingButtonState({ portions, ingredientIds, preparedIds, shoppingEntry });
    const isInList = state === "inList";

    function handleClick() {
        if (isInList) return;
        startTransition(async () => {
            try {
                await addRecipeToShopping(recipeId, portions, skippedIdsToSend(ingredientIds, preparedIds));
            } catch (error) {
                console.error(error);
            }
        });
    }

    return (
        <Button
            variant="secondary"
            aria-disabled={isInList || undefined}
            disabled={isPending || state === "allPrepared"}
            onClick={handleClick}
            className="h-16 w-32 shrink-0 flex-col gap-0.5 px-2 text-sm aria-disabled:active:scale-100"
        >
            {isInList ? <IconCheck /> : state === "allPrepared" ? <IconShoppingCartCheck /> : <IconShoppingCart />}
            {LABELS[state]}
        </Button>
    );
}
