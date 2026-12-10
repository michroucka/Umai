import { cn } from "@/lib/utils";

// No pulse while a view transition runs: an animating skeleton makes the browser repaint the sliding page every frame.
// An animation-delay is not enough, Chrome repaints during the delay too.
export function Skeleton({ className }: { className?: string }) {
    return (
        <div
            aria-hidden
            className={cn("animate-pulse view-transitioning:animate-none rounded-md bg-slate", className)}
        />
    );
}
