import { LEFT_CHOPSTICK } from "@/components/brand/chopsticks";
import { cn } from "@/lib/utils";

// More steps than this do not fit between the two header buttons of a small phone.
export const MAX_STEPS_IN_HEADER = 16;

// The more steps, the closer, shorter and thinner the sticks. The outline thickens them.
function stickSize(stepCount: number) {
    if (stepCount <= 6) return { pitch: 13, height: 34, outline: 9 };
    if (stepCount <= 10) return { pitch: 10, height: 32, outline: 4 };
    return { pitch: 9, height: 30, outline: 0 };
}

const STICK_ASPECT = 92 / 209;

// One chopstick per step, yellow up to the current one. Purely visual: the cook mode announces the step number in its
// own live region.
export function CookProgress({
    stepCount,
    reachedSteps,
    className,
}: {
    stepCount: number;
    reachedSteps: number;
    className?: string;
}) {
    const { pitch, height, outline } = stickSize(stepCount);
    const overhang = height * STICK_ASPECT - pitch;

    return (
        <div
            aria-hidden="true"
            className={cn("flex min-w-0 justify-center", className)}
            style={{ height, paddingRight: overhang }}
        >
            {Array.from({ length: stepCount }, (_, index) => (
                <span key={index} className="min-w-0 shrink" style={{ width: pitch }}>
                    <svg
                        viewBox="74 -4 92 209"
                        className={cn(
                            "max-w-none fill-current stroke-current transition-colors duration-300",
                            index < reachedSteps ? "text-yuzu" : "text-sage",
                        )}
                        strokeWidth={outline}
                        strokeLinejoin="round"
                        style={{ height, width: height * STICK_ASPECT }}
                    >
                        <path d={LEFT_CHOPSTICK} />
                    </svg>
                </span>
            ))}
        </div>
    );
}
