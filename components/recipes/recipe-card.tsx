import { Recipe } from "@/lib/types";
import { parseHoursMinutes, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CSSProperties } from "react";
import { RecipePhoto } from "@/components/recipes/recipe-photo";

const portionsPluralForms = { one: "porce", few: "porce", other: "porcí" };

export function RecipeCard({ recipe, index }: { recipe: Recipe; index: number }) {
    const prepTime = recipe.prepTime ? parseHoursMinutes(recipe.prepTime) : null;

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
                    {prepTime && (
                        <>
                            <span>
                                {[
                                    prepTime.hours > 0 && `${prepTime.hours} h`,
                                    prepTime.minutes > 0 && `${prepTime.minutes} min`,
                                ]
                                    .filter(Boolean)
                                    .join(" ")}
                            </span>
                            <span aria-hidden>·</span>
                        </>
                    )}
                    <span>
                        {recipe.portions} {pluralize(recipe.portions, portionsPluralForms)}
                    </span>
                </div>
            </div>
        </Link>
    );
}
