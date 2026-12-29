import { PageHeader } from "@/components/layout/page-header";
import { RecipeEditorSkeleton } from "@/components/recipes/recipe-editor-skeleton";

export default function NewRecipeLoading() {
    return <RecipeEditorSkeleton header={<PageHeader title="Přidat" />} />;
}
