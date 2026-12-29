import { Step } from "@/lib/types";
import { CookStepText } from "@/components/recipes/cook-step-text";
import { cn } from "@/lib/utils";

// As large as the text allows while a usual step still fits a phone without scrolling.
function stepTextSize(length: number) {
    if (length <= 90) return "text-[2.35rem] lg:text-[3.25rem]";
    if (length <= 180) return "text-[2rem] lg:text-[2.75rem]";
    if (length <= 320) return "text-[1.6rem] lg:text-[2.1rem]";
    return "text-[1.35rem] lg:text-[1.75rem]";
}

export function CookStep({
    step,
    stepNumber,
    portionsFactor,
    recipe,
    shouldIgnoreTap,
}: {
    step: Step;
    stepNumber: number;
    portionsFactor: number;
    recipe: { id: number; name: string };
    shouldIgnoreTap?: () => boolean;
}) {
    return (
        <p
            className={cn(
                stepTextSize(step.content.length),
                "leading-[1.36] font-semibold whitespace-pre-wrap wrap-break-word lg:max-w-[24em]",
            )}
        >
            <CookStepText
                text={step.content}
                factor={portionsFactor}
                stepId={step.id}
                stepNumber={stepNumber}
                recipe={recipe}
                shouldIgnoreTap={shouldIgnoreTap}
            />
        </p>
    );
}
