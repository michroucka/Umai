export function buildImportMessage(source: string, instructions: string | undefined, existingTags: string[]) {
    const parts = [source];
    if (instructions?.trim()) parts.push(`Doplňující pokyny uživatele:\n${instructions.trim()}`);
    parts.push(`Existující štítky: ${existingTags.length > 0 ? existingTags.join(", ") : "žádné"}`);
    return parts.join("\n\n");
}

export const MAX_IMPORT_PHOTOS = 8;
export const MAX_PHOTO_BASE64_LENGTH = 2_000_000;

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export function validateImportPhotos(photos: unknown): string | null {
    if (!Array.isArray(photos)) return "Fotku se nepodařilo zpracovat.";
    if (photos.length === 0) return "Přidej aspoň jednu fotku.";
    if (photos.length > MAX_IMPORT_PHOTOS) return `Najednou jde nahrát nejvýš ${MAX_IMPORT_PHOTOS} fotek.`;
    const allValid = photos.every(
        (photo) => typeof photo === "string" && photo.length <= MAX_PHOTO_BASE64_LENGTH && BASE64_PATTERN.test(photo),
    );
    return allValid ? null : "Fotku se nepodařilo zpracovat.";
}

export function buildPhotoImportContent(photos: string[], instructions: string | undefined, existingTags: string[]) {
    return [
        ...photos.map((data) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
        })),
        {
            type: "text" as const,
            text: buildImportMessage(`Fotky receptu (${photos.length}) v pořadí stránek.`, instructions, existingTags),
        },
    ];
}
