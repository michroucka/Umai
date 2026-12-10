import { HomeHeader } from "@/components/layout/home-header";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_CARD_COUNT = 6;

export default function HomeLoading() {
    return (
        <PageSkeleton>
            <div className="lg:max-w-280 lg:mx-auto">
                <HomeHeader />
                <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-x-4">
                    <Skeleton className="h-13 rounded-2xl" />
                    <Skeleton className="mt-4.5 h-17 rounded-card lg:mt-0 lg:h-13" />
                </div>
                <Skeleton className="mt-8 mb-4 h-7 w-44" />
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 md:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] md:gap-x-5 md:gap-y-7">
                    {Array.from({ length: PLACEHOLDER_CARD_COUNT }, (_, index) => (
                        <div key={index}>
                            <Skeleton className="aspect-4/3 rounded-card" />
                            <Skeleton className="mt-2.5 h-5 w-4/5" />
                            <Skeleton className="mt-1.5 h-3.5 w-1/2" />
                        </div>
                    ))}
                </div>
            </div>
        </PageSkeleton>
    );
}
