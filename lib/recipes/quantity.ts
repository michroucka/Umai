const QUARTER_FRACTIONS: Record<number, string> = { 0.25: "¼", 0.5: "½", 0.75: "¾" };

const czechNumber = (maximumFractionDigits: number) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits });

function roundMetric(amount: number): number {
    if (amount >= 100) return Math.round(amount / 5) * 5;
    if (amount >= 10) return Math.round(amount);
    return Math.max(0.5, Math.round(amount * 2) / 2);
}

type QuantityParts = { number: string; unit: string };

function formatMetric(amount: number, baseUnit: "g" | "ml", largeUnit: "kg" | "l"): QuantityParts {
    const rounded = roundMetric(amount);
    if (rounded >= 1000) return { number: czechNumber(1).format(rounded / 1000), unit: largeUnit };
    return { number: czechNumber(1).format(rounded), unit: baseUnit };
}

function formatQuarters(amount: number): string {
    const quarters = Math.max(1, Math.round(amount * 4));
    const whole = Math.floor(quarters / 4);
    const fraction = QUARTER_FRACTIONS[(quarters % 4) / 4] ?? "";
    return `${whole > 0 ? czechNumber(0).format(whole) : ""}${fraction}`;
}

function formatQuantityParts(amount: number, unit: string): QuantityParts {
    switch (unit.toLowerCase()) {
        case "g":
            return formatMetric(amount, "g", "kg");
        case "kg":
            return formatMetric(amount * 1000, "g", "kg");
        case "ml":
            return formatMetric(amount, "ml", "l");
        case "l":
            return formatMetric(amount * 1000, "ml", "l");
        default:
            return { number: formatQuarters(amount), unit };
    }
}

function joinParts({ number, unit }: QuantityParts): string {
    return [number, unit].filter(Boolean).join(" ");
}

export function formatQuantity(amount: number, unit: string): string {
    return joinParts(formatQuantityParts(amount, unit));
}

// Both ends share the unit when they format to the same one ("10–12 ks"), otherwise each keeps its own
// ("800 g–1,2 kg"). Ends that round to the same text collapse to a single amount.
export function formatQuantityRange(amount: number, amountMax: number | null | undefined, unit: string): string {
    const lower = formatQuantityParts(amount, unit);
    if (amountMax == null) return joinParts(lower);
    const upper = formatQuantityParts(amountMax, unit);
    if (joinParts(lower) === joinParts(upper)) return joinParts(lower);
    if (lower.unit === upper.unit) return joinParts({ number: `${lower.number}–${upper.number}`, unit: lower.unit });
    return `${joinParts(lower)}–${joinParts(upper)}`;
}
