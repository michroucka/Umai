import { MAX_PORTIONS, MIN_PORTIONS } from "@/lib/recipes/portions";

export function parsePrintPortions(value: string | string[] | undefined, recipePortions: number): number {
    const portions = Number(Array.isArray(value) ? value[0] : value);
    if (!Number.isInteger(portions) || portions < MIN_PORTIONS || portions > MAX_PORTIONS) return recipePortions;
    return portions;
}
