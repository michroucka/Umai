import { Fragment } from "react";
import { StepTimeButton } from "@/components/recipes/step-time-button";
import { splitStepTimes } from "@/lib/timers/step-times";
import { formatAmount, parseScalable } from "@/lib/utils";

type CookStepTextProps = {
    text: string;
    factor: number;
    stepId: number;
    stepNumber: number;
    recipe: { id: number; name: string };
};

export function CookStepText({ text, factor, stepId, stepNumber, recipe }: CookStepTextProps) {
    return (
        <>
            {parseScalable(text).map((segment, i) => {
                if (segment.type === "amount") {
                    const scaledAmount = formatAmount(segment.value * factor);
                    const label = segment.unit ? `${scaledAmount} ${segment.unit}` : scaledAmount;
                    return (
                        <span key={i} className="font-semibold">
                            {label}
                        </span>
                    );
                }

                return (
                    <Fragment key={i}>
                        {splitStepTimes(segment.value).map((part, j) =>
                            part.type === "time" ? (
                                <StepTimeButton
                                    key={j}
                                    text={part.value}
                                    durationMs={part.durationMs}
                                    stepId={stepId}
                                    stepNumber={stepNumber}
                                    recipe={recipe}
                                />
                            ) : (
                                <Fragment key={j}>{part.value}</Fragment>
                            ),
                        )}
                    </Fragment>
                );
            })}
        </>
    );
}
