import { RecipeEditorSkeleton } from "@/components/recipes/recipe-editor-skeleton";
import { RecipeSubpageHeader } from "@/components/recipes/recipe-subpage-header";

export default function EditRecipeLoading() {
    return <RecipeEditorSkeleton header={<RecipeSubpageHeader title="Upravit recept" />} />;
}
