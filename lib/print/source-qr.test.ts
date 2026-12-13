import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { sourceQrPath } from "@/lib/print/source-qr";

describe("sourceQrPath", () => {
    it("draws one square per dark module", () => {
        const url = "https://example.com/palacinky";
        const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
        const darkCount = Array.from(modules.data).filter(Boolean).length;

        const { size, d } = sourceQrPath(url);

        expect(size).toBe(modules.size);
        expect(d.match(/M/g)).toHaveLength(darkCount);
        expect(d.startsWith("M0 0h1v1h-1z")).toBe(true);
    });
});
