import { RecipeWithTags } from "@/lib/types";
import { cn, formatPrepTime, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CSSProperties } from "react";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { FavoriteButton } from "@/components/recipes/favorite-button";

export function RecipeCard({
    recipe,
    index,
    className,
}: {
    recipe: RecipeWithTags;
    index: number;
    className?: string;
}) {
    return (
        <div
            className={cn("group/card relative animate-rise [animation-delay:calc(var(--i)*45ms)]", className)}
            style={{ "--i": index } as CSSProperties}
        >
            <Link href={`/recipes/${recipe.id}`} transitionTypes={["nav-forward"]} className="group block">
                <div className="aspect-4/3 rounded-card overflow-hidden shadow-photo transition-transform duration-300 ease-spring group-active:scale-97 lg:group-hover/card:-translate-y-0.75 lg:will-change-transform">
                    <RecipePhoto src={recipe.image} id={recipe.id} />
                </div>
                <div>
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
