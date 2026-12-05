import { cn } from "@/lib/utils";

// Purely visual: the cook mode announces the step number in its own live region.
export function CookProgress({ stepCount, reachedSteps }: { stepCount: number; reachedSteps: number }) {
    return (
        <div aria-hidden="true" className="flex gap-1.25 px-5 lg:[grid-area:prog] lg:px-7">
            {Array.from({ length: stepCount }, (_, index) => (
                <span key={index} className="relative h-1 flex-1 overflow-hidden rounded-full bg-line">
                    <span
                        className={cn(
                            "absolute inset-0 origin-left bg-yuzu transition-transform duration-450 ease-smooth",
                            index < reachedSteps ? "scale-x-100" : "scale-x-0",
                        )}
                    />
                </span>
            ))}
        </div>
    );
}
