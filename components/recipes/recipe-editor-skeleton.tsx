import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";

const PLACEHOLDER_FIELD_COUNT = 4;

// The loading state of the add, edit and upgrade pages. The title shows only when it is known before the data.
export function RecipeEditorSkeleton({ eyebrow, title }: { eyebrow: string; title?: string }) {
    return (
        <PageSkeleton>
            <RecipeEditorLayout
                header={
                    <header className="pt-6 md:pt-9">
                        <p className="text-[0.8rem] uppercase tracking-widest font-medium text-rice-dim">{eyebrow}</p>
                        {title ? (
                            <h1 className="font-serif text-[2.441rem] leading-none">{title}</h1>
                        ) : (
                            <Skeleton className="mt-1 h-9.5 w-3/4" />
                        )}
                    </header>
                }
                tips={<Skeleton className="h-40 rounded-card" />}
            >
                <div className="mt-6 grid gap-5">
                    {Array.from({ length: PLACEHOLDER_FIELD_COUNT }, (_, index) => (
                        <div key={index}>
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="mt-2 h-12 rounded-2xl" />
                        </div>
                    ))}
                </div>
            </RecipeEditorLayout>
        </PageSkeleton>
    );
}
