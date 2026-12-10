export function parseUrl(input: string): URL | null {
    if (/\s/.test(input)) return null;
    try {
        const url = new URL(input);
        return url.protocol === "http:" || url.protocol === "https:" ? url : null;
    } catch {
        return null;
    }
}
