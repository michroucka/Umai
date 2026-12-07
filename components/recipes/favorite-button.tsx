"use client";

import { type ReactNode, startTransition, useOptimistic } from "react";
import { Button } from "@/components/ui/button";
import { IconHeart, IconHeartFilled } from "@tabler/icons-react";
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

    function handleClick() {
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
            variant="glass"
            size="icon"
            aria-pressed={optimisticFavorite}
            aria-label={optimisticFavorite ? "Odebrat z oblíbených" : "Přidat do oblíbených"}
            onClick={handleClick}
            className={className}
        >
            {optimisticFavorite ? <IconHeartFilled /> : <IconHeart />}
        </Button>
    );
}
