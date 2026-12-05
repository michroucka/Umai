import { RecipeForm } from "@/components/recipes/recipe-form";
import { Separator } from "@/components/ui/separator";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getRecipeDetails } from "@/lib/actions/get-recipe-details";
import { PageTransition } from "@/components/layout/page-transition";
import { notFound } from "next/navigation";

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const recipe = await db.query.recipes.findFirst({
        where: eq(recipes.id, Number(id)),
    });
    const details = recipe ? await getRecipeDetails(recipe.id) : null;
    const data = recipe && details ? { ...recipe, ...details } : null;

    if (!data) notFound();

    return (
        <PageTransition>
            <div className="xl:flex xl:h-full xl:min-h-0 xl:flex-col">
                <div className="pb-4 xl:shrink-0">
                    <h1>Upravit recept</h1>
                    <Separator className="max-w-2/3 sm:max-w-1/3 mx-auto mt-2" />
                </div>
                <RecipeForm defaultRecipe={data} />
            </div>
        </PageTransition>
    );
}
