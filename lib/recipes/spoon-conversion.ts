import { removeDiacritics } from "@/lib/utils";
import { formatQuantityRange } from "./quantity";

export type SpoonUnit = "lžíce" | "lžička" | "hrnek";

const TABLESPOONS_PER_UNIT: Record<SpoonUnit, number> = { lžíce: 1, lžička: 1 / 3, hrnek: 16 };
const MILLILITRES_PER_TABLESPOON = 15;

const UNIT_FORMS: Record<string, SpoonUnit> = {
    lžíce: "lžíce",
    lžíci: "lžíce",
    lžic: "lžíce",
    lžíc: "lžíce",
    pl: "lžíce",
    lžička: "lžička",
    lžičky: "lžička",
    lžičku: "lžička",
    lžiček: "lžička",
    čl: "lžička",
    cl: "lžička",
    hrnek: "hrnek",
    hrnky: "hrnek",
    hrnku: "hrnek",
    hrnků: "hrnek",
};

const GRAMS_PER_TABLESPOON: Array<[stems: string[], grams: number]> = [
    [["mouk"], 10],
    [["mouckov cukr"], 8],
    [["cukr", "cukr krupic"], 12],
    [["sul", "sol"], 18],
    [["olej"], 13],
    [["masl"], 14],
    [["arasidov masl"], 16],
    [["sadl"], 13],
    [["med"], 21],
    [["kakao"], 7],
    [["skrob", "solamyl"], 9],
    [["prasek do peciv", "prasku do peciv"], 12],
    [["jedl sod", "sod"], 14],
    [["ryz"], 13],
    [["vlock"], 6],
    [["strouhank"], 7],
    [["krupic"], 11],
    [["paprik"], 7],
    [["kmin"], 6],
    [["pepr"], 6],
    [["skoric"], 8],
    [["bylin", "oregan", "majorank"], 2],
    [["majonez"], 14],
    [["kecup"], 17],
    [["horcic"], 15],
    [["sojov omack"], 16],
    [["ocet", "oct"], 15],
    [["stav"], 15],
    [["smetan"], 15],
    [["jogurt"], 15],
    [["tvaroh"], 15],
    [["mlek"], 15],
    [["vod"], 15],
    [["protlak"], 16],
    [["tahini"], 15],
    [["mak"], 9],
    [["sezam"], 9],
    [["kokos"], 5],
    [["mandl"], 8],
    [["orech"], 8],
    [["parmazan"], 5],
    [["syr"], 6],
    [["drozd"], 9],
    [["zelatin"], 10],
    [["cock"], 12],
    [["sirup"], 20],
];

export function spoonUnitOf(unit: string): SpoonUnit | null {
    return UNIT_FORMS[unit.toLowerCase()] ?? null;
}

function wordsOf(text: string): string[] {
    return removeDiacritics(text)
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
}

function startsStemAt(words: string[], stemWords: string[], position: number): boolean {
    return stemWords.every((stemWord, offset) => words[position + offset]?.startsWith(stemWord));
}

function firstStemPosition(words: string[], stem: string): number {
    const stemWords = stem.split(" ");
    return words.findIndex((_, position) => startsStemAt(words, stemWords, position));
}

// The earliest match wins because step text can name more ingredients after the one being measured.
// At the same position the longest stem wins ("moučkový cukr" over "cukr").
export function gramsPerTablespoon(ingredientText: string): number | null {
    const words = wordsOf(ingredientText);
    let best: { position: number; stemLength: number; grams: number } | null = null;
    for (const [stems, grams] of GRAMS_PER_TABLESPOON) {
        for (const stem of stems) {
            const position = firstStemPosition(words, stem);
            if (position === -1) continue;
            const isBetter =
                !best || position < best.position || (position === best.position && stem.length > best.stemLength);
            if (isBetter) best = { position, stemLength: stem.length, grams };
        }
    }
    return best?.grams ?? null;
}

export function describeConversion(
    amount: number,
    unit: string,
    ingredientText: string,
    amountMax?: number | null,
): string | null {
    const spoonUnit = spoonUnitOf(unit);
    if (!spoonUnit) return null;
    const tablespoonsPerUnit = TABLESPOONS_PER_UNIT[spoonUnit];
    const convert = (factor: number, targetUnit: string) =>
        formatQuantityRange(
            amount * tablespoonsPerUnit * factor,
            amountMax == null ? null : amountMax * tablespoonsPerUnit * factor,
            targetUnit,
        );
    const volume = convert(MILLILITRES_PER_TABLESPOON, "ml");
    const gramsPerSpoon = gramsPerTablespoon(ingredientText);
    const original = formatQuantityRange(amount, amountMax, unit);
    if (gramsPerSpoon === null) return `${original} = ${volume}`;
    return `${original} ≈ ${convert(gramsPerSpoon, "g")} · ${volume}`;
}
