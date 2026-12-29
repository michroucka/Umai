import { cn } from "@/lib/utils";

// The outlines of the two chopsticks in the logo (public/brand/umai-compact.svg).
export const LEFT_CHOPSTICK =
    "M83.15,198.91c2.72,0.97 5.83,-0.42 6.93,-3.09l75.37,-184.2c0.55,-1.34 -0.12,-2.83 -1.48,-3.32l-22.78,-8.16c-1.36,-0.49 -2.82,0.24 -3.25,1.63l-58.7,190.17c-0.85,2.76 0.68,5.81 3.39,6.78z";
export const RIGHT_CHOPSTICK =
    "M101.54,198.95c2.53,1.38 5.83,0.49 7.33,-1.97l98.66,-162.42c0.75,-1.24 0.33,-2.81 -0.94,-3.51l-21.24,-11.58c-1.27,-0.69 -2.83,-0.2 -3.46,1.11l-83.14,170.88c-1.26,2.59 -0.22,5.85 2.31,7.23z";

export function ChopstickPair({ className }: { className?: string }) {
    return (
        <svg viewBox="79 0 130 201" aria-hidden="true" fill="currentColor" className={className}>
            <path d={LEFT_CHOPSTICK} />
            <path d={RIGHT_CHOPSTICK} />
        </svg>
    );
}

/** A yellow chopstick behind the text it crosses out: thick at the left edge, tapering to the right. */
export function DoneStrike({ done, className }: { done: boolean; className?: string }) {
    return (
        <svg
            viewBox="0 0 100 14"
            preserveAspectRatio="none"
            aria-hidden="true"
            data-done={done}
            className={cn(
                "pointer-events-none absolute -z-10 h-3.5 origin-left -rotate-1 fill-yuzu transition-[scale] duration-300 ease-smooth",
                done ? "scale-x-100" : "scale-x-0",
                className,
            )}
        >
            <path d="M0,0L98.8,4Q100,4.3 100,7Q100,9.7 98.8,10L0,14Z" />
        </svg>
    );
}
