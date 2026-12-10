"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { IconChevronLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { useHomeListHref } from "@/components/recipes/home-list-href";
import { PHOTO_ACTIONS_MORPH_NAME, PHOTO_MORPH_NAME, getMorphingPhoto } from "@/lib/recipes/photo-morph";
import { cn } from "@/lib/utils";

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
        <div
            className={cn(
                "flex flex-col md:max-w-[760px] md:mx-auto md:pt-6",
                "lg:grid lg:max-w-[1160px] lg:grid-cols-[300px_1fr] lg:gap-10 xl:grid-cols-[minmax(340px,400px)_1fr] xl:gap-14 lg:pt-7",
            )}
        >
            <div className="contents lg:block">
                <div className="-mx-5 md:mx-0 relative">
                    <div
                        className="aspect-square rounded-b-sheet overflow-hidden md:aspect-16/10 md:rounded-card lg:aspect-4/3"
                        style={morphingPhoto ? { viewTransitionName: PHOTO_MORPH_NAME } : undefined}
                    >
                        {morphingPhoto ? (
                            <RecipePhoto src={morphingPhoto.image} id={recipeId} size="full" priority />
                        ) : (
                            <Skeleton className="size-full rounded-none" />
                        )}
                    </div>
                    {/* Same box as the hero's button bar, so the back button stays put when the recipe replaces the skeleton. */}
                    <div
                        className="absolute top-4 inset-x-4 flex justify-between z-10"
                        style={morphingPhoto ? { viewTransitionName: PHOTO_ACTIONS_MORPH_NAME } : undefined}
                    >
                        <Button variant="glass" size="icon" asChild aria-label="Zpět">
                            <Link href={homeListHref} transitionTypes={["nav-back"]}>
                                <IconChevronLeft />
                            </Link>
                        </Button>
                    </div>
                </div>
                <div className="order-2">
                    <Skeleton className="mt-6 h-19 rounded-card" />
                    <Skeleton className="mt-7 mb-3 h-7 w-32" />
                    {Array.from({ length: PLACEHOLDER_INGREDIENT_COUNT }, (_, index) => (
                        <div
                            key={index}
                            className="flex items-center gap-3.5 py-3.25 border-b border-line last:border-b-0"
                        >
                            <Skeleton className="size-6 shrink-0 rounded-full" />
                            <Skeleton className="h-4.5 flex-1" />
                            <Skeleton className="h-4.5 w-14" />
                        </div>
                    ))}
                </div>
            </div>
            <div className="contents lg:flex lg:flex-col lg:min-w-0">
                <div className="order-1">
                    <Skeleton className="mt-5.5 h-10 w-4/5 lg:mt-1 xl:h-13" />
                    <Skeleton className="mt-2 mb-3 h-10 w-1/2 xl:h-13" />
                    <div className="flex gap-2">
                        <Skeleton className="h-7 w-24 rounded-full" />
                        <Skeleton className="h-7 w-20 rounded-full" />
                    </div>
                </div>
                <div className="order-3">
                    <Skeleton className="mt-7 mb-3 h-7 w-28" />
                    <div className="grid gap-4.5 lg:gap-5.5 lg:max-w-[40em]">
                        {Array.from({ length: PLACEHOLDER_STEP_COUNT }, (_, index) => (
                            <div key={index} className="grid grid-cols-[32px_1fr] gap-3">
                                <Skeleton className="h-7 w-5" />
                                <div className="grid gap-2">
                                    <Skeleton className="h-4.5" />
                                    <Skeleton className="h-4.5 w-11/12" />
                                    <Skeleton className="h-4.5 w-2/3" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
