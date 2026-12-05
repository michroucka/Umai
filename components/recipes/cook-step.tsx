import { Step } from "@/lib/types";
import { ScalableText } from "@/components/recipes/scalable-text";

export function CookStep({
    step,
    stepNumber,
    stepCount,
    portionsFactor,
}: {
    step: Step;
    stepNumber: number;
    stepCount: number;
    portionsFactor: number;
}) {
    return (
        <>
            <p className="text-[.8rem] font-medium uppercase tracking-widest text-rice-dim">
                <span
                    aria-hidden="true"
                    className="mb-1 block font-serif text-5xl leading-none tracking-normal text-yuzu lg:text-[4rem]"
                >
                    {stepNumber}
                </span>
                Krok {stepNumber} z {stepCount}
            </p>
            <p className="mt-3.5 text-2xl leading-normal font-medium whitespace-pre-wrap wrap-break-word md:text-[1.75rem] lg:max-w-[30em] lg:text-[1.95rem]">
                <ScalableText text={step.content} factor={portionsFactor} />
            </p>
        </>
    );
}
