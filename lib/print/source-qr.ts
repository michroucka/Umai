import QRCode from "qrcode";

const QR_OPTIONS = { errorCorrectionLevel: "M" } as const;

export function sourceQrSvg(sourceUrl: string): Promise<string> {
    return QRCode.toString(sourceUrl, {
        ...QR_OPTIONS,
        type: "svg",
        margin: 0,
        color: { dark: "#1e211f", light: "#0000" },
    });
}

/** One SVG path of all dark modules, for the PDF, whose Svg has no foreign markup. */
export function sourceQrPath(sourceUrl: string): { size: number; d: string } {
    const { modules } = QRCode.create(sourceUrl, QR_OPTIONS);
    const commands: string[] = [];
    for (let row = 0; row < modules.size; row++) {
        for (let column = 0; column < modules.size; column++) {
            if (modules.get(row, column)) commands.push(`M${column} ${row}h1v1h-1z`);
        }
    }
    return { size: modules.size, d: commands.join("") };
}
