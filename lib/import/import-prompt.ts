export function buildImportMessage(source: string, instructions: string | undefined, existingTags: string[]) {
    const parts = [source];
    if (instructions?.trim()) parts.push(`Doplňující pokyny uživatele:\n${instructions.trim()}`);
    parts.push(`Existující štítky: ${existingTags.length > 0 ? existingTags.join(", ") : "žádné"}`);
    return parts.join("\n\n");
}
