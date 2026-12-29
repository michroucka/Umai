"use client";

import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatQuantityRange } from "@/lib/recipes/quantity";
import { describeConversion } from "@/lib/recipes/spoon-conversion";
import { cn } from "@/lib/utils";

export function ConvertibleAmount({
    amount,
    amountMax = null,
    unit,
    ingredientText,
    className,
    shouldIgnoreTap,
}: {
    amount: number;
    amountMax?: number | null;
    unit: string;
    ingredientText: string;
    className?: string;
    shouldIgnoreTap?: () => boolean;
}) {
    const formatted = formatQuantityRange(amount, amountMax, unit);
    const conversion = describeConversion(amount, unit, ingredientText, amountMax);
    const [initialFormatted] = useState(formatted);
    const [hasChanged, setHasChanged] = useState(false);
    if (!hasChanged && formatted !== initialFormatted) setHasChanged(true);

    // Keyed by the shown text so every change remounts the span and replays the flash.
    const shownAmount = (
        <span key={formatted} className={cn(hasChanged && "animate-amount-flash rounded-sm")}>
            {formatted}
        </span>
    );

    if (!conversion) {
        return <span className={className}>{shownAmount}</span>;
    }

    return (
        <Popover>
            <PopoverTrigger
                aria-label={`${formatted}, převést`}
                onClick={(event) => {
                    // Radix skips its own toggle when the click is default-prevented.
                    if (shouldIgnoreTap?.()) event.preventDefault();
                }}
                // inline-flex keeps the baseline on the first line when a long range wraps.
                className={cn(
                    "inline-flex cursor-pointer rounded-sm text-left underline decoration-yuzu decoration-3 underline-offset-4 focus-visible:outline-3 focus-visible:outline-ring",
                    className,
                )}
            >
                {shownAmount}
            </PopoverTrigger>
            <PopoverContent side="top" className="w-auto px-4 py-3 text-base font-semibold">
                {conversion}
            </PopoverContent>
        </Popover>
    );
}
