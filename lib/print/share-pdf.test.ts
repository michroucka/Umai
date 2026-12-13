import { afterEach, describe, expect, it, vi } from "vitest";
import { printPdfUrl, sharePdfFile } from "@/lib/print/share-pdf";

const pdf = new File(["%PDF-"], "Recept – Umai.pdf", { type: "application/pdf" });

afterEach(() => vi.unstubAllGlobals());

describe("printPdfUrl", () => {
    it("asks for the chosen portions and leaves the photo out only when turned off", () => {
        expect(printPdfUrl(7, 4, true)).toBe("/recipes/7/print/pdf?portions=4");
        expect(printPdfUrl(7, 4, false)).toBe("/recipes/7/print/pdf?portions=4&photo=0");
    });
});

describe("sharePdfFile", () => {
    it("hands the PDF to the share sheet", async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal("navigator", { share, canShare: () => true });
        await expect(sharePdfFile(Promise.resolve(pdf))).resolves.toBe("shared");
        expect(share).toHaveBeenCalledWith({ files: [pdf] });
    });

    it("tells a closed share sheet from a failure", async () => {
        vi.stubGlobal("navigator", { share: vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")) });
        await expect(sharePdfFile(Promise.resolve(pdf))).resolves.toBe("cancelled");

        vi.stubGlobal("navigator", { share: vi.fn() });
        await expect(sharePdfFile(Promise.reject(new Error("offline")))).resolves.toBe("failed");

        vi.stubGlobal("navigator", { share: vi.fn(), canShare: () => false });
        await expect(sharePdfFile(Promise.resolve(pdf))).resolves.toBe("failed");
    });
});
