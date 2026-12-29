import { Step } from "@/lib/types";
import { pluralize } from "@/lib/utils";
import { STEP_AMOUNT_CHIP, ScalableText } from "@/components/recipes/scalable-text";

const stepPluralForms = { one: "krok", few: "kroky", other: "kroků" };

export function RecipeStepList({ steps, portionsFactor }: { steps: Step[]; portionsFactor: number }) {
    return (
        <section>
            <div className="flex items-baseline justify-between mt-7 mb-3">
                <h2 className="font-bold tracking-tight text-[1.35rem]">Postup</h2>
                <span className="text-rice-dim">
                    {steps.length} {pluralize(steps.length, stepPluralForms)}
                </span>
            </div>
            <ol className="grid gap-4.5 lg:gap-5.5 lg:text-[1.08rem] lg:max-w-[40em]">
                {steps.map((step, index) => (
                    <li key={step.id} className="grid grid-cols-[32px_1fr] gap-3 leading-[1.6]">
                        <span aria-hidden="true" className="font-display text-[1.3rem] text-yuzu leading-[1.25]">
                            {index + 1}
                        </span>
                        <span className="whitespace-pre-wrap">
                            <ScalableText
                                text={step.content}
                                factor={portionsFactor}
                                amountClassName={STEP_AMOUNT_CHIP}
                            />
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}
