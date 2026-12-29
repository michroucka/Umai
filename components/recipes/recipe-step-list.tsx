import { Step } from "@/lib/types";
import { ScalableText } from "@/components/recipes/scalable-text";

export function RecipeStepList({ steps, portionsFactor }: { steps: Step[]; portionsFactor: number }) {
    return (
        <section className="mt-7 lg:mt-1.5">
            <h2 className="mb-3.5 text-[1.55rem] leading-tight font-extrabold">Postup</h2>
            <ol className="grid max-w-[42rem] gap-4.5">
                {steps.map((step, index) => (
                    <li key={step.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5">
                        <span
                            aria-hidden="true"
                            className="-mt-1 min-w-11 font-display text-[2.9rem] leading-[1.1] text-nori"
                        >
                            {index + 1}
                        </span>
                        <span className="text-[1.125rem] leading-[1.45] font-medium whitespace-pre-wrap wrap-break-word lg:text-[1.2rem]">
                            <ScalableText
                                text={step.content}
                                factor={portionsFactor}
                                amountClassName="font-extrabold whitespace-nowrap"
                            />
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}
