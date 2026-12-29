"use client";

import { type ReactNode, useTransition } from "react";
import { IconShoppingCart, IconShoppingCartCheck, IconShoppingCartUp } from "@tabler/icons-react";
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

const ICONS = {
    add: IconShoppingCart,
    inList: IconShoppingCartCheck,
    update: IconShoppingCartUp,
    allPrepared: IconShoppingCartCheck,
} as const;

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
    const StateIcon = ICONS[state];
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
            aria-label={LABELS[state]}
            title={LABELS[state]}
            aria-disabled={isInList || undefined}
            disabled={isPending || state === "allPrepared"}
            onClick={handleClick}
            size="icon-main"
            className="aria-disabled:active:scale-100"
        >
            <StateIcon className={isInList ? "text-yuzu" : undefined} />
        </Button>
    );
}
