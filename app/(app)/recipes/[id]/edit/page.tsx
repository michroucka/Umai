import { RecipeForm } from "@/components/recipes/recipe-form";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getRecipeDetails } from "@/lib/actions/get-recipe-details";
import { PageTransition } from "@/components/layout/page-transition";
import { PageHeader } from "@/components/layout/page-header";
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
            <div className="max-w-[760px] mx-auto">
                <PageHeader eyebrow="Upravit recept" title={data.name} />
                <RecipeForm defaultRecipe={data} />
            </div>
        </PageTransition>
    );
}
