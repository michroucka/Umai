import type { ReactNode } from "react";
import { PageTransition } from "@/components/layout/page-transition";

// The fallback of a route's loading.tsx. Inside PageTransition it slides in like the page it stands for,
// so a tap answers at once and the content replaces it when the server sends it.
export function PageSkeleton({ children }: { children: ReactNode }) {
    return (
        <PageTransition>
            <div aria-busy="true" className="flex flex-1 flex-col">
                <p role="status" className="sr-only">
                    Načítám…
                </p>
                {children}
            </div>
        </PageTransition>
    );
}
