import { RecipeWithTags } from "@/lib/types";
import { formatPrepTime, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CSSProperties } from "react";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";

export function RecipeCard({ recipe, index }: { recipe: RecipeWithTags; index: number }) {
    return (
        <Link
            href={`/recipes/${recipe.id}`}
            transitionTypes={["nav-forward"]}
            className="group block animate-rise [animation-delay:calc(var(--i)*45ms)]"
            style={{ "--i": index } as CSSProperties}
        >
            <div className="aspect-4/3 rounded-card overflow-hidden shadow-photo transition-transform duration-300 ease-spring group-active:scale-97 lg:group-hover:-translate-y-0.75 lg:will-change-transform">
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
    );
}
