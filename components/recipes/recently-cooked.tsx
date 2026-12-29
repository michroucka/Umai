import { RecipeCard } from "@/components/recipes/recipe-card";
import type { RecipeWithTags } from "@/lib/types";

export type RecentCookDay = { recipeId: number; day: string };

export function RecentlyCooked({ cooks }: { cooks: { recipe: RecipeWithTags; day: string }[] }) {
    return (
        <section aria-label="Naposledy vařené" className="mt-7">
            <h2 className="text-[1.55rem] leading-tight font-extrabold mb-3">Naposledy vařené</h2>
            {/* A horizontal scroller clips vertically too; the padding leaves room for the card hover lift. */}
            <div className="-mx-(--page-x) -mt-1 flex gap-3.5 overflow-x-auto px-(--page-x) pt-1 [scrollbar-width:none]">
                {cooks.map(({ recipe, day }, index) => (
                    <RecipeCard
                        key={recipe.id}
                        recipe={recipe}
                        index={index}
                        className="w-40 shrink-0"
                        photoLabel={
                            <>
                                <span className="sr-only">Vařeno </span>
                                {day}
                            </>
                        }
                    />
                ))}
            </div>
        </section>
    );
}
