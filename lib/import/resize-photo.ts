import { MAX_PHOTO_BASE64_LENGTH } from "@/lib/import/import-prompt";

// Claude scales larger images down to this longest side anyway.
const PHOTO_MAX_SIDE = 1568;
const PHOTO_QUALITY = 0.85;
const PHOTO_FALLBACK_QUALITY = 0.7;

export async function resizePhoto(file: File): Promise<string> {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    try {
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas 2D context is not available.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        const base64 = await canvasToJpegBase64(canvas, PHOTO_QUALITY);
        return base64.length > MAX_PHOTO_BASE64_LENGTH
            ? await canvasToJpegBase64(canvas, PHOTO_FALLBACK_QUALITY)
            : base64;
    } finally {
        bitmap.close();
        // Frees the canvas backing store now instead of waiting for garbage collection.
        canvas.width = canvas.height = 0;
    }
}

async function canvasToJpegBase64(canvas: HTMLCanvasElement, quality: number) {
    const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error("Canvas could not encode a JPEG."))),
            "image/jpeg",
            quality,
        ),
    );
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
    return dataUrl.slice(dataUrl.indexOf(",") + 1);
}
