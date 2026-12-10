import { PageSkeleton } from "@/components/layout/page-skeleton";
import { RecipeDetailSkeleton } from "@/components/recipes/recipe-detail-skeleton";

export default function RecipeLoading() {
    return (
        <PageSkeleton>
            <RecipeDetailSkeleton />
        </PageSkeleton>
    );
}
