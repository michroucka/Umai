import { parseUrl } from "@/lib/import/parse-url";
import { classifySharedUrl, normalizeSourceUrl, type SharedSourceKind } from "@/lib/share/shared-url";

export const MAX_SOURCE_URL_LENGTH = 2048;

export type SourceLink = { kind: SharedSourceKind; label: string; href: string };

const KIND_LABELS: Record<Exclude<SharedSourceKind, "web">, string> = {
    instagram: "Instagram",
    youtube: "YouTube",
    tiktok: "TikTok",
    facebook: "Facebook",
};

export function isValidSourceUrlInput(input: string): boolean {
    const trimmed = input.trim();
    return trimmed === "" || (trimmed.length <= MAX_SOURCE_URL_LENGTH && parseUrl(trimmed) !== null);
}

// Stored in the same normalized form as shared links, so the share dedupe and the backup restore match them.
export function parseSourceUrlField(value: FormDataEntryValue | null): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (trimmed.length > MAX_SOURCE_URL_LENGTH) return null;
    const url = parseUrl(trimmed);
    return url ? normalizeSourceUrl(url) : null;
}

export function describeSourceLink(sourceUrl: string | null): SourceLink | null {
    if (!sourceUrl) return null;
    const url = parseUrl(sourceUrl);
    if (!url) return null;
    const kind = classifySharedUrl(url);
    const label = kind === "web" ? url.hostname.toLowerCase().replace(/^(www\.|m\.)/, "") : KIND_LABELS[kind];
    return { kind, label, href: url.href };
}

const SHORT_SOURCE_MAX_LENGTH = 48;

/** The link without the scheme and www, cut to fit beside the QR code on the printout. */
export function shortSourceUrl(href: string): string {
    const url = new URL(href);
    const path = url.pathname === "/" ? "" : url.pathname;
    const shown = `${url.hostname.replace(/^(www\.|m\.)/, "")}${path}${url.search}`;
    return shown.length > SHORT_SOURCE_MAX_LENGTH ? `${shown.slice(0, SHORT_SOURCE_MAX_LENGTH - 1)}…` : shown;
}
