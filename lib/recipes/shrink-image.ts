import sharp from "sharp";

// Enough for the detail photo on a 3x phone screen; phone photos are often 4000 px and several MB.
export const MAX_IMAGE_SIDE = 1600;
const WEBP_QUALITY = 80;

// The shorter side, so the 4:3 card crop stays sharp: a phone card is about 170 x 128 CSS px, 510 x 383 at 3x.
export const THUMBNAIL_MIN_SIDE = 450;
const THUMBNAIL_WEBP_QUALITY = 75;

export async function createThumbnail(input: Buffer): Promise<Buffer> {
    return sharp(input)
        .rotate()
        .resize({
            width: THUMBNAIL_MIN_SIDE,
            height: THUMBNAIL_MIN_SIDE,
            fit: "outside",
            withoutEnlargement: true,
        })
        .webp({ quality: THUMBNAIL_WEBP_QUALITY })
        .toBuffer();
}

export async function shrinkImage(input: Buffer): Promise<Buffer> {
    return sharp(input)
        .rotate()
        .resize({ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();
}
