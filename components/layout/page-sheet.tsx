import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The cream sheet under a page's green header: it reaches the screen edges and the bottom, so it has to be a direct
 * child of PageTransition (or of another flex column that fills it).
 */
export function PageSheet({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div
            className={cn(
                "surface-sheet relative -mx-(--page-x) -mb-(--page-bottom) flex flex-1 flex-col rounded-t-sheet px-(--sheet-x) pt-5.5 pb-(--page-bottom) [--sheet-x:1.5rem] md:rounded-tr-none md:pt-7 md:[--sheet-x:2.5rem]",
                className,
            )}
        >
            {children}
        </div>
    );
}
