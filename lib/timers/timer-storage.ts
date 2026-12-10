import type { CountdownSnapshot } from "@/hooks/use-countdown";

export const TIMERS_STORAGE_KEY = "umai.timers";
const TIMERS_STORAGE_VERSION = 1;

export type Timer = {
    id: number;
    label: string;
    durationMs: number;
    recipe: { id: number; name: string };
    source?: string;
    snapshot: CountdownSnapshot;
};

// Checked by hand, not with zod: TimersProvider sits in the app layout, so this module is in every page's bundle,
// and Turbopack keeps most of zod (also zod/mini) even for these few checks, about 20 KB gzip.
type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

function isCountdownSnapshot(value: unknown): value is CountdownSnapshot {
    if (!isRecord(value)) return false;
    switch (value.status) {
        case "idle":
        case "finished":
            return true;
        case "running":
            return isNumber(value.endsAt);
        case "paused":
            return isNumber(value.remainingMs) && value.remainingMs >= 0;
        default:
            return false;
    }
}

function isTimer(value: unknown): value is Timer {
    return (
        isRecord(value) &&
        Number.isSafeInteger(value.id) &&
        (value.id as number) > 0 &&
        typeof value.label === "string" &&
        isNumber(value.durationMs) &&
        value.durationMs > 0 &&
        isRecord(value.recipe) &&
        Number.isSafeInteger(value.recipe.id) &&
        typeof value.recipe.name === "string" &&
        (value.source === undefined || typeof value.source === "string") &&
        isCountdownSnapshot(value.snapshot)
    );
}

/** Reads the saved timers. Missing, corrupt or older data gives an empty list instead of an error. */
export function readStoredTimers(storage: Storage): Timer[] {
    try {
        const raw = storage.getItem(TIMERS_STORAGE_KEY);
        if (raw === null) return [];
        const stored: unknown = JSON.parse(raw);
        if (!isRecord(stored) || stored.version !== TIMERS_STORAGE_VERSION || !Array.isArray(stored.timers)) return [];
        return stored.timers.every(isTimer) ? stored.timers : [];
    } catch {
        return [];
    }
}

export function writeStoredTimers(storage: Storage, timers: Timer[]) {
    try {
        if (timers.length === 0) storage.removeItem(TIMERS_STORAGE_KEY);
        else storage.setItem(TIMERS_STORAGE_KEY, JSON.stringify({ version: TIMERS_STORAGE_VERSION, timers }));
    } catch {
        // Private mode or a full quota: the timers still run, they only will not survive a reload.
    }
}

export function sameSnapshot(a: CountdownSnapshot, b: CountdownSnapshot) {
    if (a.status !== b.status) return false;
    if (a.status === "running" && b.status === "running") return a.endsAt === b.endsAt;
    if (a.status === "paused" && b.status === "paused") return a.remainingMs === b.remainingMs;
    return true;
}
