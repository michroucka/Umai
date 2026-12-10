import { describe, expect, it } from "vitest";
import {
    MAX_PHOTO_BASE64_LENGTH,
    buildImportMessage,
    buildPhotoImportContent,
    buildVideoImportContent,
    validateImportPhotos,
} from "@/lib/import/import-prompt";

describe("buildImportMessage", () => {
    it("lists the existing tags after the source", () => {
        expect(buildImportMessage("Recept", undefined, ["Polévka", "Česká"])).toBe(
            "Recept\n\nExistující štítky: Polévka, Česká",
        );
    });

    it("says there are none when no tag exists", () => {
        expect(buildImportMessage("Recept", undefined, [])).toBe("Recept\n\nExistující štítky: žádné");
    });

    it("adds the trimmed user instructions before the tags", () => {
        expect(buildImportMessage("Recept", "  bez cibule ", ["Polévka"])).toBe(
            "Recept\n\nDoplňující pokyny uživatele:\nbez cibule\n\nExistující štítky: Polévka",
        );
    });

    it("ignores blank instructions", () => {
        expect(buildImportMessage("Recept", "   ", [])).toBe("Recept\n\nExistující štítky: žádné");
    });
});

describe("buildPhotoImportContent", () => {
    it("puts the photos in order before the text", () => {
        expect(buildPhotoImportContent(["AAA", "BBB"], "bez cibule", ["Polévka"])).toEqual([
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAA" } },
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "BBB" } },
            {
                type: "text",
                text: "Fotky receptu (2) v pořadí stránek.\n\nDoplňující pokyny uživatele:\nbez cibule\n\nExistující štítky: Polévka",
            },
        ]);
    });
});

describe("validateImportPhotos", () => {
    it("accepts 1 to 8 base64 strings", () => {
        expect(validateImportPhotos(["QUJD"])).toBeNull();
        expect(validateImportPhotos(Array(8).fill("QUJD"))).toBeNull();
    });
    it("refuses an empty list", () => {
        expect(validateImportPhotos([])).toBe("Přidej aspoň jednu fotku.");
    });
    it("refuses more than 8 photos", () => {
        expect(validateImportPhotos(Array(9).fill("QUJD"))).toBe("Najednou jde nahrát nejvýš 8 fotek.");
    });
    it("refuses non-strings, non-base64 and oversized photos", () => {
        const invalid = "Fotku se nepodařilo zpracovat.";
        expect(validateImportPhotos("QUJD")).toBe(invalid);
        expect(validateImportPhotos([42])).toBe(invalid);
        expect(validateImportPhotos(["data:image/jpeg;base64,QUJD"])).toBe(invalid);
        expect(validateImportPhotos(["A".repeat(MAX_PHOTO_BASE64_LENGTH + 1)])).toBe(invalid);
    });
});

describe("buildVideoImportContent", () => {
    const input = {
        url: "https://www.tiktok.com/@kuchar/video/1",
        title: "Rychlá polévka",
        caption: "Recept v komentáři",
        transcript: "Dáme dvě cibule.",
        frames: ["AAA", "BBB"],
    };

    it("names every part in a text block before the frames", () => {
        const [text, ...images] = buildVideoImportContent(input, ["Polévka"]);
        expect(text).toEqual({
            type: "text",
            text: [
                "Video z https://www.tiktok.com/@kuchar/video/1",
                "Název: Rychlá polévka",
                "Popisek:\nRecept v komentáři",
                "Přepis řeči:\nDáme dvě cibule.",
                "Snímky z videa (2) následují v časovém pořadí.",
                "Recept může být rozdělený mezi popisek, přepis řeči a snímky. Snímky často ukazují množství surovin.",
                "Existující štítky: Polévka",
            ].join("\n\n"),
        });
        expect(images).toEqual([
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAA" } },
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "BBB" } },
        ]);
    });

    it("says when the transcript, caption or frames are missing", () => {
        const content = buildVideoImportContent({ ...input, caption: "  ", transcript: null, frames: [] }, []);
        expect(content).toHaveLength(1);
        const text = (content[0] as { text: string }).text;
        expect(text).toContain("Popisek: není k dispozici");
        expect(text).toContain("Přepis řeči: není k dispozici");
        expect(text).toContain("Snímky z videa: nejsou k dispozici");
        expect(text).not.toContain("následují");
    });
});
