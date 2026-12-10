import sharp from "sharp";

// Enough for the detail photo on a 3x phone screen; phone photos are often 4000 px and several MB.
export const MAX_IMAGE_SIDE = 1600;
const WEBP_QUALITY = 80;

export async function shrinkImage(input: Buffer): Promise<Buffer> {
    return sharp(input)
        .rotate()
        .resize({ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();
}
