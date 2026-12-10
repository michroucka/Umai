"use client";

import { useEffect, useRef } from "react";
import { markRecipeReviewedAction } from "@/lib/actions/mark-recipe-reviewed";

// Cleared from the client because card links are prefetched: a write during the server render could clear the badge unseen.
export function MarkReviewed({ recipeId, needsReview }: { recipeId: number; needsReview: boolean }) {
    const marked = useRef(false);

    useEffect(() => {
        if (!needsReview || marked.current) return;
        marked.current = true;
        markRecipeReviewedAction(recipeId).catch(() => {
            marked.current = false;
        });
    }, [needsReview, recipeId]);

    return null;
}
