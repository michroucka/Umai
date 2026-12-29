"use client";

import { type ReactNode, startTransition, useOptimistic, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconHeartFilled } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { toggleFavorite } from "@/lib/actions/toggle-favorite";

export function FavoriteButton({
    recipeId,
    favorite,
    className,
}: {
    recipeId: number;
    favorite: boolean;
    className?: string;
}): ReactNode {
    const [optimisticFavorite, setOptimisticFavorite] = useOptimistic(favorite);
    const [clickCount, setClickCount] = useState(0);

    function handleClick() {
        setClickCount((count) => count + 1);
        startTransition(async () => {
            try {
                const newFavoriteState = !optimisticFavorite;
                setOptimisticFavorite(newFavoriteState);
                await toggleFavorite(recipeId, newFavoriteState);
            } catch (error) {
                console.error(error);
            }
        });
    }

    return (
        <Button
            variant="secondary"
            size="icon-lg"
            aria-pressed={optimisticFavorite}
            aria-label={optimisticFavorite ? "Odebrat z oblíbených" : "Přidat do oblíbených"}
            onClick={handleClick}
            className={className}
        >
            {/* A new key remounts the icon, so the pop plays again on every click but not on page load. */}
            <span
                key={clickCount}
                className={clickCount > 0 ? "grid place-items-center animate-pop" : "grid place-items-center"}
            >
                <IconHeartFilled className={cn("size-6", optimisticFavorite ? "text-yuzu" : "text-sage")} />
            </span>
        </Button>
    );
}
