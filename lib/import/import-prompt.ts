import type Anthropic from "@anthropic-ai/sdk";

export function buildImportMessage(source: string, instructions: string | undefined, existingTags: string[]) {
    const parts = [source];
    if (instructions?.trim()) parts.push(`Doplňující pokyny uživatele:\n${instructions.trim()}`);
    parts.push(`Existující štítky: ${existingTags.length > 0 ? existingTags.join(", ") : "žádné"}`);
    return parts.join("\n\n");
}

export const MAX_IMPORT_PHOTOS = 8;
export const MAX_PHOTO_BASE64_LENGTH = 1_000_000;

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

export type VideoImportInput = {
    url: string;
    title: string;
    caption: string;
    transcript: string | null;
    frames: string[];
};

export function buildVideoImportContent(
    input: VideoImportInput,
    existingTags: string[],
): Anthropic.Beta.BetaContentBlockParam[] {
    const caption = input.caption.trim();
    const transcript = input.transcript?.trim();
    const parts = [
        `Video z ${input.url}`,
        ...(input.title.trim() ? [`Název: ${input.title.trim()}`] : []),
        caption ? `Popisek:\n${caption}` : "Popisek: není k dispozici",
        transcript ? `Přepis řeči:\n${transcript}` : "Přepis řeči: není k dispozici",
        input.frames.length > 0
            ? `Snímky z videa (${input.frames.length}) následují v časovém pořadí.`
            : "Snímky z videa: nejsou k dispozici",
        "Recept může být rozdělený mezi popisek, přepis řeči a snímky. Snímky často ukazují množství surovin.",
    ];
    return [
        { type: "text", text: buildImportMessage(parts.join("\n\n"), undefined, existingTags) },
        ...input.frames.map((data) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
        })),
    ];
}
