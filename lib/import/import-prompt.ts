import { normalizeTagNames, tagKey } from "@/lib/recipes/tag-names";

export function buildImportMessage(source: string, instructions: string | undefined, existingTags: string[]) {
    const parts = [source];
    if (instructions?.trim()) parts.push(`Doplňující pokyny uživatele:\n${instructions.trim()}`);
    parts.push(`Existující štítky: ${existingTags.length > 0 ? existingTags.join(", ") : "žádné"}`);
    return parts.join("\n\n");
}

export function matchExistingTags(suggested: string[], existing: string[]) {
    const existingNamesByKey = new Map(existing.map((name) => [tagKey(name), name]));
    return normalizeTagNames(suggested).map((name) => existingNamesByKey.get(tagKey(name)) ?? name);
}
