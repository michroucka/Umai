export type PdfShareOutcome = "shared" | "cancelled" | "failed";

export function isHomeScreenApp(): boolean {
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

export function printPdfUrl(recipeId: number, portions: number, showPhoto: boolean): string {
    return `/recipes/${recipeId}/print/pdf?portions=${portions}${showPhoto ? "" : "&photo=0"}`;
}

export async function fetchPdfFile(url: string, filename: string): Promise<File> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`PDF request failed: ${response.status}`);
    return new File([await response.blob()], filename, { type: "application/pdf" });
}

// The share sheet of an iOS home screen app offers Print and Save to Files for a PDF.
export async function sharePdfFile(file: Promise<File>): Promise<PdfShareOutcome> {
    try {
        const files = [await file];
        if (navigator.canShare && !navigator.canShare({ files })) return "failed";
        await navigator.share({ files });
        return "shared";
    } catch (error) {
        return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "failed";
    }
}
