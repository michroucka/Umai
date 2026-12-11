import { lookup } from "node:dns/promises";

export function capitalize(text: string): string {
    return text.charAt(0).toLocaleUpperCase("cs-CZ") + text.slice(1);
}

const MAX_REDIRECTS = 5;
const PRIVATE_HOST_ERROR = "Adresy z lokální sítě nejsou povolené.";

// Server běží v domácí síti a v tailnetu – nedovolíme stahovat adresy z lokální sítě.
// Přijímá hostname z URL (IPv6 v hranatých závorkách) i adresu z DNS (IPv6 bez závorek).
export function isPrivateHost(hostname: string): boolean {
    const host = hostname.toLowerCase();
    if (host.startsWith("[")) return true;
    // IPv6 z DNS: povolíme jen globální unicast 2000::/3, vše ostatní (::1, fc00::/7, fe80::/10, ::ffff:…) blokujeme.
    if (host.includes(":")) return !/^[23][0-9a-f]{0,3}:/.test(host);
    return (
        host === "localhost" ||
        host.endsWith(".local") ||
        /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
        // 100.64.0.0/10 – CGNAT, používá ho Tailscale
        /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)
    );
}

// Kontroluje i adresy, na které se doména přeloží (např. 127.0.0.1.nip.io).
// Mezi kontrolou a stažením se DNS teoreticky může změnit (DNS rebinding); pro osobní aplikaci to akceptujeme.
async function assertPublicUrl(url: URL): Promise<void> {
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Odkaz musí vést na webovou stránku.");
    if (isPrivateHost(url.hostname)) throw new Error(PRIVATE_HOST_ERROR);

    let addresses: { address: string }[];
    try {
        addresses = await lookup(url.hostname, { all: true });
    } catch {
        throw new Error("Stránku se nepodařilo najít.");
    }
    if (addresses.some(({ address }) => isPrivateHost(address))) throw new Error(PRIVATE_HOST_ERROR);
}

// Přesměrování procházíme ručně, aby každý cíl prošel kontrolou lokálních adres.
export async function fetchPublicUrl(url: URL): Promise<Response> {
    const signal = AbortSignal.timeout(15000);
    let current = url;
    for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
        await assertPublicUrl(current);
        const res = await fetch(current, {
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
                "Accept-Language": "cs,en;q=0.8",
            },
            redirect: "manual",
            signal,
        });
        const location = res.headers.get("location");
        if (res.status < 300 || res.status >= 400 || !location) return res;
        current = new URL(location, current);
    }
    throw new Error("Stránka přesměrovává příliš mnohokrát.");
}

// Bounds the decoded page (a few hundred gzip bytes can expand to megabytes) before any parsing.
const MAX_PAGE_CHARS = 2 * 1024 * 1024;

async function readTextCapped(res: Response, maxChars: number): Promise<string> {
    if (!res.body) return "";
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let text = "";
    for (;;) {
        const { done, value } = await reader.read();
        if (done) return text;
        text += value;
        if (text.length >= maxChars) {
            await reader.cancel();
            return text.slice(0, maxChars);
        }
    }
}

export async function fetchRecipeSource(url: URL): Promise<string> {
    const res = await fetchPublicUrl(url);
    if (!res.ok) throw new Error(`Stránka vrátila chybu ${res.status}.`);
    const html = await readTextCapped(res, MAX_PAGE_CHARS);

    const jsonLd = findJsonLdRecipe(html);
    if (jsonLd) return `Strukturovaná data receptu z ${url}:\n${JSON.stringify(jsonLd)}`;

    const ogImage = findOgImage(html);
    const text = htmlToText(html);
    if (text.length < 200) throw new Error("Na stránce se nepodařilo najít recept. Zkus vložit text receptu.");

    return `Text stránky ${url}:${ogImage ? `\nObrázek: ${ogImage}` : ""}\n\n${text.slice(0, 100_000)}`;
}

// All tag patterns stop at the next "<" or ">", and closing tags are found by a forward search that
// resumes after the match, so every function here runs in linear time on hostile pages.
function findClosingTag(html: string, tagName: string, from: number): RegExpExecArray | null {
    const closing = new RegExp(`</${tagName}>`, "gi");
    closing.lastIndex = from;
    return closing.exec(html);
}

function findOgImage(html: string): string | undefined {
    for (const [tag] of html.matchAll(/<meta\b[^<>]*>/gi)) {
        if (/property=["']og:image["']/i.test(tag)) return tag.match(/content=["']([^"']+)["']/i)?.[1];
    }
    return undefined;
}

function jsonLdBlocks(html: string): string[] {
    const blocks: string[] = [];
    const scriptOpen = /<script\b[^<>]*>/gi;
    for (let open; (open = scriptOpen.exec(html));) {
        const start = open.index + open[0].length;
        const close = findClosingTag(html, "script", start);
        if (!close) break;
        if (/type=["']application\/ld\+json["']/i.test(open[0])) blocks.push(html.slice(start, close.index));
        scriptOpen.lastIndex = close.index + close[0].length;
    }
    return blocks;
}

export function findJsonLdRecipe(html: string): unknown {
    for (const content of jsonLdBlocks(html)) {
        try {
            const recipe = findRecipeNode(JSON.parse(content));
            if (recipe) return recipe;
        } catch {
            // nevalidní JSON-LD přeskočíme
        }
    }
    return null;
}

function findRecipeNode(node: unknown): unknown {
    if (Array.isArray(node)) {
        for (const item of node) {
            const found = findRecipeNode(item);
            if (found) return found;
        }
        return null;
    }
    if (node && typeof node === "object") {
        const obj = node as Record<string, unknown>;
        const type = obj["@type"];
        if (type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"))) return obj;
        if (obj["@graph"]) return findRecipeNode(obj["@graph"]);
    }
    return null;
}

// Like the old /<(script|...)[^>]*>[\s\S]*?<\/\1>/ replace: an element without a closing tag is kept.
function removeNonContentElements(html: string): string {
    const elementOpen = /<(script|style|noscript|svg|nav|footer|header)\b[^<>]*>/gi;
    const unclosed = new Set<string>();
    let out = "";
    let copiedUpTo = 0;
    for (let open; (open = elementOpen.exec(html));) {
        const tagName = open[1].toLowerCase();
        if (unclosed.has(tagName)) continue;
        const close = findClosingTag(html, tagName, elementOpen.lastIndex);
        if (!close) {
            unclosed.add(tagName);
            continue;
        }
        out += html.slice(copiedUpTo, open.index) + " ";
        copiedUpTo = close.index + close[0].length;
        elementOpen.lastIndex = copiedUpTo;
    }
    return out + html.slice(copiedUpTo);
}

export function htmlToText(html: string): string {
    return removeNonContentElements(html)
        .replace(/<br\s*\/?>|<\/(p|li|h\d|div)>/gi, "\n")
        .replace(/<[^<>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s*\n+/g, "\n")
        .trim();
}
