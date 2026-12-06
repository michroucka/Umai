import { removeDiacritics } from "@/lib/utils";

export const MAX_TAG_LENGTH = 30;
export const MAX_TAGS_PER_RECIPE = 10;

export function tagKey(name: string) {
    return removeDiacritics(name.trim().toLowerCase());
}

export function normalizeTagNames(names: unknown): string[] {
    if (!Array.isArray(names)) return [];

    const tagNamesByKey = new Map<string, string>();
    for (const candidate of names) {
        if (typeof candidate !== "string") continue;
        const collapsed = candidate.trim().replace(/\s+/g, " ").slice(0, MAX_TAG_LENGTH).trim();
        if (!collapsed) continue;
        const name = collapsed.charAt(0).toUpperCase() + collapsed.slice(1);
        const key = tagKey(name);
        if (!tagNamesByKey.has(key)) tagNamesByKey.set(key, name);
    }
    return [...tagNamesByKey.values()].slice(0, MAX_TAGS_PER_RECIPE);
}

export function parseTagsField(value: FormDataEntryValue | null): string[] {
    if (typeof value !== "string") return [];
    try {
        return normalizeTagNames(JSON.parse(value));
    } catch {
        return [];
    }
}
