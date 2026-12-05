import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

type Segment = { type: "text"; value: string } | { type: "amount"; value: number; unit: string };

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function parsePrepTime(hours: number, minutes: number): number | null {
    return hours !== 0 || minutes !== 0 ? hours * 60 + minutes : null;
}

export function parseHoursMinutes(prepTime: number) {
    return { hours: Math.floor(prepTime / 60), minutes: prepTime % 60 };
}

type PluralForms = { one: string; few: string; other: string };

const czechPluralRules = new Intl.PluralRules("cs-CZ");

// Czech has a fourth category, "many", but only for decimals ("2,5 porce"). Counts here are whole numbers,
// so it falls back to "other".
export function pluralize(count: number, forms: PluralForms): string {
    const category = czechPluralRules.select(count);
    return category === "one" || category === "few" ? forms[category] : forms.other;
}

export function formatAmount(amount: number): string {
    if (amount >= 10) return Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(amount);
    if (amount >= 1) return Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 }).format(amount);
    return Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(amount);
}

export function parseScalable(text: string): Segment[] {
    return text
        .split(/\{([^}]+)\}/)
        .map((token, i): Segment => {
            if (i % 2 === 0) {
                return { type: "text", value: token };
            }

            const match = token.trim().match(/^(\d+(?:[.,]\d+)?)(?:\/(\d+))?\s*(.*)$/);
            const denominator = match?.[2] ? Number(match[2]) : 1;
            if (!match || denominator === 0) {
                return { type: "text", value: `{${token}}` };
            }

            return {
                type: "amount",
                value: Number(match[1].replace(",", ".")) / denominator,
                unit: match[3],
            };
        })
        .filter((segment) => segment.type !== "text" || segment.value !== "");
}

export function removeDiacritics(text: string) {
    return text.normalize("NFD").replace(/\p{Mark}/gu, "");
}

export function formatPrepTime(prepTime: number) {
    const { hours, minutes } = parseHoursMinutes(prepTime);
    return [hours > 0 && `${hours} h`, minutes > 0 && `${minutes} min`].filter(Boolean).join(" ");
}
