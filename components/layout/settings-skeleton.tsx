import { PageSheet } from "@/components/layout/page-sheet";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { SettingsHeader } from "@/components/layout/settings-header";
import { SettingsContent } from "@/components/layout/settings-group";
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
            <SettingsHeader title={title} backHref={backHref} />
            <PageSheet>
                <SettingsContent>
                    {Array.from({ length: groupCount }, (_, index) => (
                        <div key={index}>
                            <Skeleton className="mb-3 h-6 w-36" />
                            <div className="flex items-center gap-3.5 py-2.5">
                                <Skeleton className="size-11.5 shrink-0 rounded-full" />
                                <div className="flex-1">
                                    <Skeleton className="h-5 w-2/5" />
                                    <Skeleton className="mt-2 h-4 w-4/5" />
                                </div>
                            </div>
                        </div>
                    ))}
                </SettingsContent>
            </PageSheet>
        </PageSkeleton>
    );
}
