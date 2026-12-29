import { RecipeEditorSkeleton } from "@/components/recipes/recipe-editor-skeleton";
import { RecipeSubpageHeader } from "@/components/recipes/recipe-subpage-header";

export default function UpgradeRecipeLoading() {
    return <RecipeEditorSkeleton header={<RecipeSubpageHeader title="Vylepšení pomocí AI" />} />;
}
