// A card sets this on tap; the detail it opens reads it during its first client render, so only that card's
// photo and the detail photo share a view transition name. Pages opened any other way keep the plain slide.
let morphingRecipeId: number | null = null;

export const PHOTO_MORPH_NAME = "recipe-photo";
// A little longer than the slide, so the names stay until the transition has finished.
export const PHOTO_MORPH_MS = 600;

export function startPhotoMorph(recipeId: number) {
    morphingRecipeId = recipeId;
}

export function isPhotoMorphing(recipeId: number) {
    return morphingRecipeId === recipeId;
}

export function endPhotoMorph() {
    morphingRecipeId = null;
}
