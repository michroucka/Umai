"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageSheet } from "@/components/layout/page-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { detailSheetClass, ingredientColumnClass } from "@/components/recipes/recipe-detail";
import { HeroPhoto, heroBarClass, heroBodyClass } from "@/components/recipes/recipe-hero";
import { useHomeListHref } from "@/components/recipes/home-list-href";
import { PHOTO_ACTIONS_MORPH_NAME, getMorphingPhoto } from "@/lib/recipes/photo-morph";

const PLACEHOLDER_INGREDIENT_COUNT = 5;
const PLACEHOLDER_STEP_COUNT = 3;

// Mirrors the layout of RecipeDetail. A tapped card's photo already sits in the hero, so the card photo
// morphs into it during the slide instead of into an empty box.
export function RecipeDetailSkeleton() {
    const { id } = useParams<{ id: string }>();
    const recipeId = Number(id);
    const [morphingPhoto] = useState(() => getMorphingPhoto(recipeId));
    const homeListHref = useHomeListHref();

    return (
        <div className="flex flex-1 flex-col">
            {/* Same box as the hero's button bar, so the back button stays put when the recipe replaces the skeleton. */}
            <div
                className={heroBarClass}
                style={morphingPhoto ? { viewTransitionName: PHOTO_ACTIONS_MORPH_NAME } : undefined}
            >
                <BackLink href={homeListHref} />
            </div>
            <div className={heroBodyClass}>
                {morphingPhoto && <HeroPhoto image={morphingPhoto.image} recipeId={recipeId} isMorphTarget />}
                <Skeleton className="mt-1.5 h-12 w-2/5 lg:h-16" />
                <Skeleton className="mt-2 h-12 w-1/3 lg:h-16" />
                <Skeleton className="mt-4 h-5 w-24" />
            </div>
            <PageSheet className={detailSheetClass}>
                <div className={ingredientColumnClass}>
                    <div>
                        <div className="mb-2 flex h-11 items-center justify-between">
                            <Skeleton className="h-7 w-32" />
                            <Skeleton className="h-11 w-44 rounded-full" />
                        </div>
                        {Array.from({ length: PLACEHOLDER_INGREDIENT_COUNT }, (_, index) => (
                            <div key={index} className="flex min-h-12 items-center gap-3">
                                <div className="w-23 shrink-0">
                                    <Skeleton className="h-5 w-16" />
                                </div>
                                <Skeleton className="h-5 w-2/5" />
                            </div>
                        ))}
                    </div>
                </div>
                <div className="mt-7 lg:mt-1.5">
                    <Skeleton className="mb-3.5 h-7 w-28" />
                    <div className="grid max-w-[42rem] gap-4.5">
                        {Array.from({ length: PLACEHOLDER_STEP_COUNT }, (_, index) => (
                            <div key={index} className="grid grid-cols-[2.75rem_1fr] gap-3.5">
                                <Skeleton className="h-11 w-7" />
                                <div className="grid gap-2">
                                    <Skeleton className="h-4.5" />
                                    <Skeleton className="h-4.5 w-2/3" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </PageSheet>
        </div>
    );
}
