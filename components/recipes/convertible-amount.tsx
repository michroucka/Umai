"use client";

import { IconArrowsExchange } from "@tabler/icons-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatQuantity } from "@/lib/recipes/quantity";
import { describeConversion } from "@/lib/recipes/spoon-conversion";
import { cn } from "@/lib/utils";

export function ConvertibleAmount({
    amount,
    unit,
    ingredientText,
    className,
    shouldIgnoreTap,
}: {
    amount: number;
    unit: string;
    ingredientText: string;
    className?: string;
    shouldIgnoreTap?: () => boolean;
}) {
    const formatted = formatQuantity(amount, unit);
    const conversion = describeConversion(amount, unit, ingredientText);

    if (!conversion) {
        return <span className={className}>{formatted}</span>;
    }

    return (
        <Popover>
            <PopoverTrigger
                aria-label={`${formatted}, převést`}
                onClick={(event) => {
                    // Radix skips its own toggle when the click is default-prevented.
                    if (shouldIgnoreTap?.()) event.preventDefault();
                }}
                className={cn(
                    "cursor-pointer rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-nori-light",
                    className,
                )}
            >
                {formatted}
                <IconArrowsExchange
                    aria-hidden="true"
                    className="ml-[.2em] inline size-[.9em] align-[-0.1em] text-rice-dim"
                />
            </PopoverTrigger>
            <PopoverContent
                side="top"
                className="w-auto rounded-card bg-slate px-3.5 py-2.5 text-[.9rem] text-rice shadow-photo ring-0"
            >
                {conversion}
            </PopoverContent>
        </Popover>
    );
}
