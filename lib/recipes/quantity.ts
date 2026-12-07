const QUARTER_FRACTIONS: Record<number, string> = { 0.25: "¼", 0.5: "½", 0.75: "¾" };

const czechNumber = (maximumFractionDigits: number) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits });

function roundMetric(amount: number): number {
    if (amount >= 100) return Math.round(amount / 5) * 5;
    if (amount >= 10) return Math.round(amount);
    return Math.max(0.5, Math.round(amount * 2) / 2);
}

function formatMetric(amount: number, baseUnit: "g" | "ml", largeUnit: "kg" | "l"): string {
    const rounded = roundMetric(amount);
    if (rounded >= 1000) return `${czechNumber(1).format(rounded / 1000)} ${largeUnit}`;
    return `${czechNumber(1).format(rounded)} ${baseUnit}`;
}

function formatQuarters(amount: number): string {
    const quarters = Math.max(1, Math.round(amount * 4));
    const whole = Math.floor(quarters / 4);
    const fraction = QUARTER_FRACTIONS[(quarters % 4) / 4] ?? "";
    return `${whole > 0 ? czechNumber(0).format(whole) : ""}${fraction}`;
}

export function formatQuantity(amount: number, unit: string): string {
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
            return [formatQuarters(amount), unit].filter(Boolean).join(" ");
    }
}
