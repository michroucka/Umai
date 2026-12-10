const UPLOAD_PATH = /^\/uploads\/([^/]+)$/;

/** The card-sized copy of an uploaded photo; a photo from another host has none and stays as it is. */
export function thumbnailSrc(src: string): string {
    const match = UPLOAD_PATH.exec(src);
    return match ? `/uploads/thumbs/${match[1]}` : src;
}
