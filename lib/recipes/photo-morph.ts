// A card sets this on tap; the detail it opens reads it during its first client render, so only that card's
// photo and the detail photo share a view transition name. Pages opened any other way keep the plain slide.
// The photo is kept too: the detail skeleton shows it while the recipe loads, so the morph has a target at once.
// Once the skeleton has taken the morph, the detail that replaces it does not name its photo again: the swap
// would otherwise run a second, half-second transition that morphs the photo onto itself.
type MorphingPhoto = { recipeId: number; image: string | null; takenBySkeleton: boolean };

let morphingPhoto: MorphingPhoto | null = null;

export const PHOTO_MORPH_NAME = "recipe-photo";
// The buttons over the photo get their own layer above the morphing photo, which would cover them otherwise.
export const PHOTO_ACTIONS_MORPH_NAME = "recipe-photo-actions";
// A little longer than the slide, so the names stay until the transition has finished.
export const PHOTO_MORPH_MS = 600;

export function startPhotoMorph(recipeId: number, image: string | null) {
    morphingPhoto = { recipeId, image, takenBySkeleton: false };
}

export function isPhotoMorphing(recipeId: number) {
    return morphingPhoto?.recipeId === recipeId && !morphingPhoto.takenBySkeleton;
}

// For the detail skeleton. It keeps returning the photo after taking it, because React may render the skeleton twice.
export function takePhotoMorphForSkeleton(recipeId: number): { image: string | null } | null {
    if (morphingPhoto?.recipeId !== recipeId) return null;
    morphingPhoto.takenBySkeleton = true;
    return { image: morphingPhoto.image };
}

export function endPhotoMorph() {
    morphingPhoto = null;
}
