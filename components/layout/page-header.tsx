import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Longer titles, usually a recipe name, do not fit a phone at full size.
const LONG_TITLE_LENGTH = 10;

export function PageHeader({
    title,
    back,
    action,
    className,
}: {
    title: string;
    back?: ReactNode;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <header className={cn("flex min-h-11.5 items-center gap-3.5 pt-4.5 pb-4.5 md:pt-7.5 md:pb-6", className)}>
            {back}
            <h1
                className={cn(
                    "min-w-0 flex-1 font-display wrap-break-word",
                    title.length > LONG_TITLE_LENGTH
                        ? "text-[1.75rem] md:text-[2.5rem]"
                        : back
                          ? "text-[2.6rem] md:text-[3.25rem]"
                          : "text-[clamp(2.2rem,calc(24vw-2.6rem),3.25rem)] md:text-[4rem]",
                    "leading-[1.15]",
                )}
            >
                {title}
            </h1>
            {action}
        </header>
    );
}
