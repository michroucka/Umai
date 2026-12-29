import { HomeTitle, HomeTopBar, homeToolsClass } from "@/components/layout/home-header";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { recipeGridClass } from "@/components/recipes/recipe-card";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_CARD_COUNT = 6;

export default function HomeLoading() {
    return (
        <PageSkeleton>
            <div className="mx-auto w-full max-w-300">
                <HomeTopBar />
                <div className={homeToolsClass}>
                    <HomeTitle />
                    <Skeleton className="h-13.5 rounded-full" />
                    <Skeleton className="mt-1.5 h-24 rounded-card md:mt-0 md:h-18" />
                </div>
                <Skeleton className="mt-7 mb-3.5 h-7 w-44" />
                <div className={recipeGridClass}>
                    {Array.from({ length: PLACEHOLDER_CARD_COUNT }, (_, index) => (
                        <div key={index}>
                            <Skeleton className="aspect-6/5 rounded-card md:aspect-4/3" />
                            <Skeleton className="mt-2.5 h-6 w-4/5" />
                            <Skeleton className="mt-1.5 h-4 w-1/2" />
                        </div>
                    ))}
                </div>
            </div>
        </PageSkeleton>
    );
}
