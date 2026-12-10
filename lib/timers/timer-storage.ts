// zod/mini: this module runs in every page's bundle (TimersProvider sits in the app layout), and the full
// zod would add about 30 KB gzip there.
import * as z from "zod/mini";
import type { CountdownSnapshot } from "@/hooks/use-countdown";

export const TIMERS_STORAGE_KEY = "umai.timers";
const TIMERS_STORAGE_VERSION = 1;

const countdownSnapshotSchema = z.discriminatedUnion("status", [
    z.object({ status: z.literal("idle") }),
    z.object({ status: z.literal("running"), endsAt: z.number() }),
    z.object({ status: z.literal("paused"), remainingMs: z.number().check(z.nonnegative()) }),
    z.object({ status: z.literal("finished") }),
]) satisfies z.ZodMiniType<CountdownSnapshot>;

const timerSchema = z.object({
    id: z.int().check(z.positive()),
    label: z.string(),
    durationMs: z.number().check(z.positive()),
    recipe: z.object({ id: z.int(), name: z.string() }),
    source: z.optional(z.string()),
    snapshot: countdownSnapshotSchema,
});

const storedTimersSchema = z.object({
    version: z.literal(TIMERS_STORAGE_VERSION),
    timers: z.array(timerSchema),
});

export type Timer = z.infer<typeof timerSchema>;

/** Reads the saved timers. Missing, corrupt or older data gives an empty list instead of an error. */
export function readStoredTimers(storage: Storage): Timer[] {
    try {
        const raw = storage.getItem(TIMERS_STORAGE_KEY);
        if (raw === null) return [];
        const parsed = storedTimersSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data.timers : [];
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
