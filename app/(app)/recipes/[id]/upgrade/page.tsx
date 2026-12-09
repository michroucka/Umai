import Link from "next/link";
import { notFound } from "next/navigation";
import { IconChevronLeft } from "@tabler/icons-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";
import { UpgradeTips } from "@/components/recipes/recipe-form-tips";
import { RecipeUpgrade } from "@/components/recipes/recipe-upgrade";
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
            <RecipeEditorLayout
                header={
                    <div className="flex items-end gap-3">
                        <Link
                            href={`/recipes/${recipeId}`}
                            aria-label="Zpět na recept"
                            className="grid size-11 shrink-0 place-items-center rounded-full bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90"
                            transitionTypes={["nav-back"]}
                        >
                            <IconChevronLeft size={22} />
                        </Link>
                        <div className="min-w-0 flex-1">
                            <PageHeader eyebrow="Vylepšení pomocí AI" title={recipe.name} />
                        </div>
                    </div>
                }
                tips={<UpgradeTips />}
            >
                <RecipeUpgrade recipeId={recipeId} recipe={recipe} />
            </RecipeEditorLayout>
        </PageTransition>
    );
}
