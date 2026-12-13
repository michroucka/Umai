export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

// Desktop browsers mostly lack navigator.share, and some refuse it (NotAllowedError); both fall back to the clipboard.
export async function shareOrCopyText(text: string): Promise<ShareOutcome> {
    if (typeof navigator.share === "function") {
        try {
            await navigator.share({ text });
            return "shared";
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
        }
    }
    try {
        await navigator.clipboard.writeText(text);
        return "copied";
    } catch {
        return "failed";
    }
}
