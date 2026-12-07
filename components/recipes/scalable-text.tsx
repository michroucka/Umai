import { ConvertibleAmount } from "@/components/recipes/convertible-amount";
import { formatQuantity } from "@/lib/recipes/quantity";
import { parseScalable, type Segment } from "@/lib/utils";
import { Fragment } from "react";

type ScalableTextProps = {
    text: string;
    factor: number;
    convertAmounts?: boolean;
};

const INGREDIENT_WORDS_AFTER_AMOUNT = 4;

export function textAfterAmount(segments: Segment[], index: number): string {
    const next = segments[index + 1];
    if (next?.type !== "text") return "";
    const untilPunctuation = next.value.split(/[,.;:()]/)[0];
    return untilPunctuation.trim().split(/\s+/).slice(0, INGREDIENT_WORDS_AFTER_AMOUNT).join(" ");
}

export function ScaledAmount({
    value,
    unit,
    factor,
    ingredientText = "",
    shouldIgnoreTap,
}: {
    value: number;
    unit: string;
    factor: number;
    ingredientText?: string;
    shouldIgnoreTap?: () => boolean;
}) {
    return (
        <ConvertibleAmount
            amount={value * factor}
            unit={unit}
            ingredientText={ingredientText}
            className="font-semibold"
            shouldIgnoreTap={shouldIgnoreTap}
        />
    );
}

export function ScalableText({ text, factor, convertAmounts = true }: ScalableTextProps) {
    const segments = parseScalable(text);

    return (
        <>
            {segments.map((segment, i) => {
                if (segment.type === "text") {
                    return <Fragment key={i}>{segment.value}</Fragment>;
                }

                if (!convertAmounts) {
                    return (
                        <span key={i} className="font-semibold">
                            {formatQuantity(segment.value * factor, segment.unit)}
                        </span>
                    );
                }

                return (
                    <ScaledAmount
                        key={i}
                        value={segment.value}
                        unit={segment.unit}
                        factor={factor}
                        ingredientText={textAfterAmount(segments, i)}
                    />
                );
            })}
        </>
    );
}
