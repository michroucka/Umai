const MAX_OWN_ITEM_NAME_LENGTH = 100;

export function normalizeOwnItemName(name: string): string {
    return name.replace(/\s+/g, " ").trim().slice(0, MAX_OWN_ITEM_NAME_LENGTH).trimEnd();
}
