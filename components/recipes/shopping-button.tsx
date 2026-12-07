"use client";

import { type ReactNode, useTransition } from "react";
import { IconCheck, IconShoppingCart } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { addRecipeToShopping } from "@/lib/actions/shopping";

// The icon sits above the label and the width is fixed, so "Vařit" beside it stays the wider button
// on a 375 px phone and does not jump when the label changes.
export function ShoppingButton({
    recipeId,
    portions,
    shoppingPortions,
}: {
    recipeId: number;
    portions: number;
    shoppingPortions: number | null;
}): ReactNode {
    const [isPending, startTransition] = useTransition();
    const inListWithSamePortions = shoppingPortions === portions;
    const label = shoppingPortions === null ? "Do nákupu" : inListWithSamePortions ? "V nákupu" : "Upravit nákup";

    function handleClick() {
        if (inListWithSamePortions) return;
        startTransition(async () => {
            try {
                await addRecipeToShopping(recipeId, portions);
            } catch (error) {
                console.error(error);
            }
        });
    }

    return (
        <Button
            variant="secondary"
            aria-disabled={inListWithSamePortions || undefined}
            disabled={isPending}
            onClick={handleClick}
            className="h-16 w-32 shrink-0 flex-col gap-0.5 px-2 text-sm aria-disabled:active:scale-100"
        >
            {inListWithSamePortions ? <IconCheck /> : <IconShoppingCart />}
            {label}
        </Button>
    );
}
