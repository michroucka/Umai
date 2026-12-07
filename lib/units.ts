import { removeDiacritics } from "@/lib/utils";

export const UNITS = ["g", "ml", "ks", "lžíce", "lžičky", "dle chuti", "dle potřeby"];

function unitSearchKey(text: string) {
    return removeDiacritics(text.trim().toLowerCase());
}

export function filterUnitSuggestions(units: readonly string[], query: string) {
    const queryKey = unitSearchKey(query);
    return units.filter((unit) => unitSearchKey(unit).includes(queryKey));
}
