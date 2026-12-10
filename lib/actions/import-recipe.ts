"use server";

import { fetchRecipeSource } from "@/lib/import/recipe-source";
import { parseUrl } from "@/lib/import/parse-url";
import { requireDevice } from "@/lib/auth/session";
import { buildImportMessage, buildPhotoImportContent, validateImportPhotos } from "@/lib/import/import-prompt";
import { requestImportedRecipe, type ImportResult } from "@/lib/import/claude-import";
import { listTagNames } from "@/lib/recipes/tags";
import { parseSourceUrlField } from "@/lib/recipes/source-link";

export async function importRecipe(input: string, instructions?: string): Promise<ImportResult> {
    await requireDevice();
    const trimmed = input.trim();
    if (!trimmed) return { ok: false, error: "Vlož URL nebo text receptu." };
    if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." };

    let source: string;
    const url = parseUrl(trimmed);
    if (url) {
        try {
            source = await fetchRecipeSource(url);
        } catch (e) {
            return { ok: false, error: e instanceof Error ? e.message : "Stránku se nepodařilo stáhnout." };
        }
    } else {
        source = trimmed;
    }

    const existingTags = await listTagNames();
    const result = await requestImportedRecipe(buildImportMessage(source, instructions, existingTags), existingTags);
    const sourceUrl = url ? parseSourceUrlField(url.href) : null;
    return result.ok && sourceUrl ? { ...result, sourceUrl } : result;
}

export async function importRecipeFromPhotos(photos: string[], instructions?: string): Promise<ImportResult> {
    await requireDevice();
    if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." };
    const photosError = validateImportPhotos(photos);
    if (photosError) return { ok: false, error: photosError };

    const existingTags = await listTagNames();
    const result = await requestImportedRecipe(
        buildPhotoImportContent(photos, instructions, existingTags),
        existingTags,
    );
    return result.ok ? { ok: true, recipe: { ...result.recipe, imageUrl: null } } : result;
}
