"use client";

import { RecipeWithTags } from "@/lib/types";
import { cn, formatPrepTime, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CSSProperties, ReactNode, useRef } from "react";
import { PHOTO_MORPH_MS, PHOTO_MORPH_NAME, startPhotoMorph } from "@/lib/recipes/photo-morph";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { FavoriteButton } from "@/components/recipes/favorite-button";

// Cards rise one after another, but only the first screenful waits its turn: with the full delay, the 60th card
// would stay invisible for almost 3 s while someone scrolls down to it.
const MAX_STAGGER_STEPS = 10;

export function RecipeCard({
    recipe,
    index,
    className,
    photoLabel,
}: {
    recipe: RecipeWithTags;
    index: number;
    className?: string;
    photoLabel?: ReactNode;
}) {
    const photoRef = useRef<HTMLDivElement>(null);

    // Named only for this tap: the same recipe can show twice on the home page, and names must be unique.
    function morphPhotoIntoDetail() {
        const photo = photoRef.current;
        if (!photo) return;
        startPhotoMorph(recipe.id, recipe.image);
        photo.style.viewTransitionName = PHOTO_MORPH_NAME;
        setTimeout(() => (photo.style.viewTransitionName = ""), PHOTO_MORPH_MS);
    }

    return (
        <div
            className={cn("group/card relative animate-rise [animation-delay:calc(var(--i)*45ms)]", className)}
            style={{ "--i": Math.min(index, MAX_STAGGER_STEPS) } as CSSProperties}
        >
            <Link
                href={`/recipes/${recipe.id}`}
                transitionTypes={["nav-forward"]}
                className="group block"
                onClick={morphPhotoIntoDetail}
            >
                <div
                    ref={photoRef}
                    className="relative aspect-4/3 rounded-card overflow-hidden shadow-photo transition-transform duration-300 ease-spring group-active:scale-97 lg:group-hover/card:-translate-y-0.75 lg:will-change-transform"
                >
                    <RecipePhoto src={recipe.image} id={recipe.id} size="thumb" />
                    {photoLabel && (
                        <span className="absolute top-2 left-2 rounded-full bg-rice/90 px-2 py-0.5 text-[0.72rem] font-semibold text-ink">
                            {photoLabel}
                        </span>
                    )}
                    {recipe.needsReview && (
                        <span className="absolute bottom-2 left-2 rounded-full bg-rice/90 px-2 py-0.5 text-[0.72rem] font-semibold text-ink">
                            Ke kontrole
                        </span>
                    )}
                </div>
                {/* The photo above is positioned, so it paints over plain blocks; relative keeps its shadow under the title. */}
                <div className="relative">
                    <h3 className="font-serif text-[1.15rem] leading-[1.15] mt-2.5 text-balance">{recipe.name}</h3>
                    <div className="text-[0.8rem] text-rice-dim mt-1 flex gap-2 items-center">
                        {!!recipe.prepTime && (
                            <>
                                <span>{formatPrepTime(recipe.prepTime)}</span>
                                <span aria-hidden>·</span>
                            </>
                        )}
                        <span>
                            {recipe.portions} {pluralize(recipe.portions, PORTIONS_PLURAL_FORMS)}
                        </span>
                    </div>
                </div>
            </Link>
            {/* Outside the link: a button inside an <a> is invalid and its tap would also open the recipe.
                The hover lift therefore hangs on the wrapper (group/card), so the heart rises with the photo. */}
            <FavoriteButton
                recipeId={recipe.id}
                favorite={recipe.favorite}
                className="absolute top-2 right-2 size-9 duration-300 lg:group-hover/card:-translate-y-0.75"
            />
        </div>
    );
}
