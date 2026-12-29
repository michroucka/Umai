import { PageSheet } from "@/components/layout/page-sheet";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ShoppingHeader } from "@/components/shopping/shopping-header";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_ITEM_COUNT = 6;

export default function ShoppingLoading() {
    return (
        <PageSkeleton>
            <ShoppingHeader />
            <Skeleton className="relative mb-5 h-14 max-w-[680px] rounded-full" />
            <PageSheet className="pt-4">
                <div className="w-full max-w-[680px]">
                    <Skeleton className="my-3 h-5 w-40" />
                    {Array.from({ length: PLACEHOLDER_ITEM_COUNT }, (_, index) => (
                        <div key={index} className="flex min-h-13 items-center justify-between">
                            <Skeleton className="h-5 w-2/5" />
                            <Skeleton className="h-5 w-14" />
                        </div>
                    ))}
                </div>
            </PageSheet>
        </PageSkeleton>
    );
}
