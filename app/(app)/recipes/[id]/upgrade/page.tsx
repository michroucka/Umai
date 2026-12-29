import { notFound } from "next/navigation";
import { PageTransition } from "@/components/layout/page-transition";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";
import { UpgradeTips } from "@/components/recipes/recipe-form-tips";
import { RecipeUpgrade } from "@/components/recipes/recipe-upgrade";
import { RecipeSubpageHeader } from "@/components/recipes/recipe-subpage-header";
import { requireDevice } from "@/lib/auth/session";
import { loadUpgradeRecipe } from "@/lib/recipes/recipe-upgrade";

export default async function UpgradeRecipePage({ params }: { params: Promise<{ id: string }> }) {
    await requireDevice();
    const { id } = await params;
    const recipeId = Number(id);
    const recipe = loadUpgradeRecipe(recipeId);
    if (!recipe) notFound();

    return (
        <PageTransition>
            <RecipeEditorLayout header={<RecipeSubpageHeader title="Vylepšení pomocí AI" />} tips={<UpgradeTips />}>
                <h2 className="mb-1 text-[1.55rem] leading-tight font-extrabold wrap-break-word">{recipe.name}</h2>
                <RecipeUpgrade recipeId={recipeId} recipe={recipe} />
            </RecipeEditorLayout>
        </PageTransition>
    );
}
