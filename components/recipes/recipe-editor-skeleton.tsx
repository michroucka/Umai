import type { ReactNode } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";

const PLACEHOLDER_FIELD_COUNT = 4;

// The loading state of the add, edit and upgrade pages.
export function RecipeEditorSkeleton({ header }: { header: ReactNode }) {
    return (
        <PageSkeleton>
            <RecipeEditorLayout header={header} tips={<Skeleton className="h-40 rounded-card" />}>
                <div className="grid gap-5">
                    {Array.from({ length: PLACEHOLDER_FIELD_COUNT }, (_, index) => (
                        <div key={index}>
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="mt-2 h-13.5 rounded-2xl" />
                        </div>
                    ))}
                </div>
            </RecipeEditorLayout>
        </PageSkeleton>
    );
}
