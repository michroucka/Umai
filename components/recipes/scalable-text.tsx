import { formatAmount, parseScalable } from "@/lib/utils";
import { Fragment } from "react";

type ScalableTextProps = {
    text: string;
    factor: number;
};

export function ScaledAmount({ value, unit, factor }: { value: number; unit: string; factor: number }) {
    const scaledAmount = formatAmount(value * factor);
    return <span className="font-semibold">{unit ? `${scaledAmount} ${unit}` : scaledAmount}</span>;
}

export function ScalableText({ text, factor }: ScalableTextProps) {
    const segments = parseScalable(text);

    return (
        <>
            {segments.map((segment, i) => {
                if (segment.type === "text") {
                    return <Fragment key={i}>{segment.value}</Fragment>;
                }

                return <ScaledAmount key={i} value={segment.value} unit={segment.unit} factor={factor} />;
            })}
        </>
    );
}
