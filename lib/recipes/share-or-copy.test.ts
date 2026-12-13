import { afterEach, describe, expect, it, vi } from "vitest";
import { shareOrCopyText } from "@/lib/recipes/share-or-copy";

function stubNavigator(share: unknown, writeText = vi.fn().mockResolvedValue(undefined)) {
    vi.stubGlobal("navigator", { share, clipboard: { writeText } });
    return writeText;
}

afterEach(() => vi.unstubAllGlobals());

describe("shareOrCopyText", () => {
    it("opens the share sheet when the browser has one", async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        const writeText = stubNavigator(share);
        await expect(shareOrCopyText("recept")).resolves.toBe("shared");
        expect(share).toHaveBeenCalledWith({ text: "recept" });
        expect(writeText).not.toHaveBeenCalled();
    });

    it("does nothing more when the user closes the share sheet", async () => {
        const writeText = stubNavigator(vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")));
        await expect(shareOrCopyText("recept")).resolves.toBe("cancelled");
        expect(writeText).not.toHaveBeenCalled();
    });

    it("copies the text when sharing is missing or refused", async () => {
        const writeText = stubNavigator(undefined);
        await expect(shareOrCopyText("recept")).resolves.toBe("copied");
        expect(writeText).toHaveBeenCalledWith("recept");

        stubNavigator(vi.fn().mockRejectedValue(new DOMException("no", "NotAllowedError")));
        await expect(shareOrCopyText("recept")).resolves.toBe("copied");
    });

    it("reports a failure when the clipboard refuses too", async () => {
        stubNavigator(undefined, vi.fn().mockRejectedValue(new Error("denied")));
        await expect(shareOrCopyText("recept")).resolves.toBe("failed");
    });
});
