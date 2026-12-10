import { PageSkeleton } from "@/components/layout/page-skeleton";
import { SettingsHeader } from "@/components/layout/settings-header";
import { Skeleton } from "@/components/ui/skeleton";

export function SettingsSkeleton({
    title,
    backHref,
    groupCount,
}: {
    title: string;
    backHref: string;
    groupCount: number;
}) {
    return (
        <PageSkeleton>
            <div className="mx-auto max-w-[760px] pb-8">
                <SettingsHeader title={title} backHref={backHref} />
                {Array.from({ length: groupCount }, (_, index) => (
                    <div key={index} className="mt-6.5">
                        <Skeleton className="mb-2 h-3.5 w-36" />
                        <Skeleton className="h-28 rounded-card" />
                    </div>
                ))}
            </div>
        </PageSkeleton>
    );
}
