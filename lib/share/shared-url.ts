import { parseUrl } from "@/lib/import/recipe-source";

export type SharedSourceKind = "instagram" | "tiktok" | "facebook" | "youtube" | "web";

const KIND_DOMAINS: Record<Exclude<SharedSourceKind, "web">, string[]> = {
    instagram: ["instagram.com"],
    tiktok: ["tiktok.com"],
    facebook: ["facebook.com", "fb.watch"],
    youtube: ["youtube.com", "youtu.be"],
};

const TRACKING_PARAMS = ["igsh", "igshid", "si", "fbclid", "feature"];

export function extractSharedUrl(input: string): URL | null {
    const match = input.match(/https?:\/\/[^\s<>"]+/i);
    if (!match) return null;
    return parseUrl(match[0].replace(/[.,;:!?)\]]+$/, ""));
}

function isDomainOrSubdomain(host: string, domain: string): boolean {
    return host === domain || host.endsWith(`.${domain}`);
}

export function classifySharedUrl(url: URL): SharedSourceKind {
    const host = url.hostname.toLowerCase();
    for (const [kind, domains] of Object.entries(KIND_DOMAINS)) {
        if (domains.some((domain) => isDomainOrSubdomain(host, domain))) return kind as SharedSourceKind;
    }
    return "web";
}

function stripPrefixes(host: string): string {
    return host.replace(/^(www\.|m\.)/, "");
}

function youtubeVideoId(url: URL, host: string): string | null {
    if (host === "youtu.be") return url.pathname.split("/")[1] || null;
    if (isDomainOrSubdomain(host, "youtube.com")) {
        const shorts = url.pathname.match(/^\/shorts\/([^/]+)/);
        if (shorts) return shorts[1];
        if (url.pathname === "/watch") return url.searchParams.get("v") || null;
    }
    return null;
}

export function normalizeSourceUrl(url: URL): string {
    const host = stripPrefixes(url.host.toLowerCase());
    const videoId = youtubeVideoId(url, stripPrefixes(url.hostname.toLowerCase()));
    if (videoId) return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

    const params = new URLSearchParams(url.search);
    for (const name of [...params.keys()]) {
        if (name.toLowerCase().startsWith("utm_") || TRACKING_PARAMS.includes(name.toLowerCase())) params.delete(name);
    }
    const query = params.toString();
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.protocol}//${host}${path}${query ? `?${query}` : ""}`;
}
