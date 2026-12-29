import { RecipeForm } from "@/components/recipes/recipe-form";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";
import { FormTips } from "@/components/recipes/recipe-form-tips";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getRecipeDetails } from "@/lib/actions/get-recipe-details";
import { PageTransition } from "@/components/layout/page-transition";
import { RecipeSubpageHeader } from "@/components/recipes/recipe-subpage-header";
import { notFound } from "next/navigation";
import { requireDevice } from "@/lib/auth/session";
import { listTagNames } from "@/lib/recipes/tags";

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
    await requireDevice();
    const { id } = await params;
    const recipe = await db.query.recipes.findFirst({
        where: eq(recipes.id, Number(id)),
    });
    const details = recipe ? await getRecipeDetails(recipe.id) : null;
    const data = recipe && details ? { ...recipe, ...details } : null;

    if (!data) notFound();
    const existingTags = await listTagNames();

    return (
        <PageTransition>
            <RecipeEditorLayout header={<RecipeSubpageHeader title="Upravit recept" />} tips={<FormTips />}>
                <RecipeForm defaultRecipe={data} existingTags={existingTags} />
            </RecipeEditorLayout>
        </PageTransition>
    );
}
