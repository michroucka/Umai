import Link from "next/link";
import { notFound } from "next/navigation";
import { IconChevronLeft } from "@tabler/icons-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";
import { UpgradeTips } from "@/components/recipes/recipe-form-tips";
import { RecipeUpgrade } from "@/components/recipes/recipe-upgrade";
import { Button } from "@/components/ui/button";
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
                    <PageHeader
                        eyebrow="Vylepšení pomocí AI"
                        title={recipe.name}
                        action={
                            <Button variant="slate" size="icon" asChild aria-label="Zpět na recept">
                                <Link href={`/recipes/${recipeId}`} transitionTypes={["nav-back"]}>
                                    <IconChevronLeft />
                                </Link>
                            </Button>
                        }
                    />
                }
                tips={<UpgradeTips />}
            >
                <RecipeUpgrade recipeId={recipeId} recipe={recipe} />
            </RecipeEditorLayout>
        </PageTransition>
    );
}
