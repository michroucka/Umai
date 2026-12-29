import { type ReactNode, ViewTransition } from "react";

const navTransitions = {
    "nav-forward": "nav-forward",
    "nav-back": "nav-back",
    "nav-fade": "nav-fade",
    default: "none",
};

// React names every top-level DOM node inside a ViewTransition separately, so the page needs a single root
// element to slide as one screen. It also carries the background and full height: a snapshot has no background
// of its own and the previous page would show through the new one.
// Its padding lives in variables, so PageSheet can cancel it and reach the screen edges.
export function PageTransition({ children }: { children: ReactNode }) {
    return (
        <ViewTransition enter={navTransitions} exit={navTransitions} default="none">
            <div className="flex min-h-[calc(100dvh-var(--status-bar-strip))] flex-col overflow-x-clip bg-background px-(--page-x) pb-(--page-bottom) [--page-bottom:calc(var(--tab-bar-clearance)+1.5rem)] [--page-x:1.25rem] md:[--page-bottom:3.5rem] md:[--page-x:2.5rem]">
                {children}
            </div>
        </ViewTransition>
    );
}
