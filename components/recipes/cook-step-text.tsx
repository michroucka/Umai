import { Fragment } from "react";
import { StepTimeButton } from "@/components/recipes/step-time-button";
import { STEP_AMOUNT_CHIP, ScaledAmount, textAfterAmount } from "@/components/recipes/scalable-text";
import { splitStepTimes } from "@/lib/timers/step-times";
import { parseScalable } from "@/lib/utils";

type CookStepTextProps = {
    text: string;
    factor: number;
    stepId: number;
    stepNumber: number;
    recipe: { id: number; name: string };
    shouldIgnoreTap?: () => boolean;
};

export function CookStepText({ text, factor, stepId, stepNumber, recipe, shouldIgnoreTap }: CookStepTextProps) {
    const segments = parseScalable(text);

    return (
        <>
            {segments.map((segment, i) => {
                if (segment.type === "amount") {
                    return (
                        <ScaledAmount
                            key={i}
                            value={segment.value}
                            unit={segment.unit}
                            factor={factor}
                            ingredientText={textAfterAmount(segments, i)}
                            shouldIgnoreTap={shouldIgnoreTap}
                            className={STEP_AMOUNT_CHIP}
                        />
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
                                    shouldIgnoreTap={shouldIgnoreTap}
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
