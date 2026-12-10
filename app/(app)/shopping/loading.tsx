import { PageHeader } from "@/components/layout/page-header";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_ITEM_COUNT = 6;

export default function ShoppingLoading() {
    return (
        <PageSkeleton>
            <PageHeader eyebrow="Nákupní seznam" title="Nákup" />
            <div className="mt-5">
                {Array.from({ length: PLACEHOLDER_ITEM_COUNT }, (_, index) => (
                    <div key={index} className="flex items-center gap-3.5 py-3.25 border-b border-line last:border-b-0">
                        <Skeleton className="size-6 shrink-0 rounded-full" />
                        <Skeleton className="h-4.5 flex-1" />
                        <Skeleton className="h-4.5 w-14" />
                    </div>
                ))}
            </div>
        </PageSkeleton>
    );
}
