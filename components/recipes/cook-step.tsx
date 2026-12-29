import { Step } from "@/lib/types";
import { CookStepText } from "@/components/recipes/cook-step-text";

export function CookStep({
    step,
    stepNumber,
    stepCount,
    portionsFactor,
    recipe,
    shouldIgnoreTap,
}: {
    step: Step;
    stepNumber: number;
    stepCount: number;
    portionsFactor: number;
    recipe: { id: number; name: string };
    shouldIgnoreTap?: () => boolean;
}) {
    return (
        <>
            <p className="text-[.8rem] font-medium uppercase tracking-widest text-rice-dim">
                <span
                    aria-hidden="true"
                    className="mb-1 block font-display text-[2.6rem] leading-none text-yuzu lg:text-[3.4rem]"
                >
                    {stepNumber}
                </span>
                Krok {stepNumber} z {stepCount}
            </p>
            <p className="mt-3.5 text-2xl leading-normal font-medium whitespace-pre-wrap wrap-break-word md:text-[1.75rem] lg:max-w-[30em] lg:text-[1.95rem]">
                <CookStepText
                    text={step.content}
                    factor={portionsFactor}
                    stepId={step.id}
                    stepNumber={stepNumber}
                    recipe={recipe}
                    shouldIgnoreTap={shouldIgnoreTap}
                />
            </p>
        </>
    );
}
