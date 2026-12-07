import { RecipeCard } from "@/components/recipes/recipe-card";
import type { RecipeWithTags } from "@/lib/types";

export function RecentlyCooked({ recipes }: { recipes: RecipeWithTags[] }) {
    return (
        <section aria-label="Naposledy vařené" className="mt-7">
            <h2 className="font-serif text-[1.5625rem] mb-3">Naposledy vařené</h2>
            <div className="-mx-5 flex gap-3.5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
                {recipes.map((recipe, index) => (
                    <RecipeCard key={recipe.id} recipe={recipe} index={index} className="w-38 shrink-0" />
                ))}
            </div>
        </section>
    );
}
