import QRCode from "qrcode";

export function sourceQrSvg(sourceUrl: string): Promise<string> {
    return QRCode.toString(sourceUrl, {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "M",
        color: { dark: "#1e211f", light: "#0000" },
    });
}
