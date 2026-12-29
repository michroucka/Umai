"use client";

import { RecipeWithTags } from "@/lib/types";
import { cn, formatPrepTime, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CSSProperties, ReactNode, useRef } from "react";
import { longestWordWidth } from "@/lib/recipes/longest-word-width";
import { PHOTO_MORPH_MS, PHOTO_MORPH_NAME, startPhotoMorph } from "@/lib/recipes/photo-morph";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { FavoriteButton } from "@/components/recipes/favorite-button";

export const recipeGridClass =
    "grid grid-cols-2 gap-x-3.5 gap-y-5 md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] md:gap-x-5 md:gap-y-6.5";

const photoLabelClass = "absolute left-2 rounded-full bg-rice px-2.5 py-0.5 text-[0.8rem] font-bold text-ink";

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
                className="group @container block"
                onClick={morphPhotoIntoDetail}
            >
                <div
                    ref={photoRef}
                    className="relative aspect-6/5 overflow-hidden rounded-card transition-transform duration-300 ease-spring group-active:scale-97 md:aspect-4/3 lg:group-hover/card:-translate-y-0.75 lg:will-change-transform"
                >
                    <RecipePhoto src={recipe.image} id={recipe.id} size="thumb" />
                    {photoLabel && <span className={cn(photoLabelClass, "top-2")}>{photoLabel}</span>}
                    {recipe.needsReview && <span className={cn(photoLabelClass, "bottom-2")}>Ke kontrole</span>}
                </div>
                <h3
                    style={{ "--longest-word": longestWordWidth(recipe.name) } as CSSProperties}
                    className="mt-2 font-display text-[clamp(.85rem,calc(90cqw/var(--longest-word)),1.25rem)] leading-[1.25] wrap-break-word"
                >
                    {recipe.name}
                </h3>
                <p className="mt-0.5 text-[.95rem] leading-snug text-muted-foreground">
                    {[
                        recipe.prepTime ? formatPrepTime(recipe.prepTime) : null,
                        `${recipe.portions} ${pluralize(recipe.portions, PORTIONS_PLURAL_FORMS)}`,
                    ]
                        .filter(Boolean)
                        .join(", ")}
                </p>
            </Link>
            {/* Outside the link: a button inside an <a> is invalid and its tap would also open the recipe.
                The hover lift therefore hangs on the wrapper (group/card), so the heart rises with the photo. */}
            <FavoriteButton
                recipeId={recipe.id}
                favorite={recipe.favorite}
                className="absolute top-2 right-2 size-9.5 bg-nori duration-300 after:absolute after:-inset-1.5 hover:bg-nori-deep lg:group-hover/card:-translate-y-0.75"
            />
        </div>
    );
}
