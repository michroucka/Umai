"use server";

import { z } from "zod";
import { requireDevice } from "@/lib/auth/session";
import { MAX_TIMER_MS } from "@/lib/timers/timer-limits";
import { replaceTimerPushes } from "@/lib/push/push-store";

export type TimerToNotify = {
    id: number;
    label: string;
    recipe: { id: number; name: string };
    remainingMs: number;
};

const MAX_TIMERS = 20;
// A timer finishing on the client syncs slightly before its server-side sendAt, so rows due soon must survive.
// Dismissing or pausing in the last 5 s may still send the push, which is fine.
const FINISHING_GRACE_MS = 5_000;

const timersSchema = z
    .array(
        z.object({
            id: z.number().int(),
            label: z.string().max(200),
            recipe: z.object({ id: z.number().int(), name: z.string().max(200) }),
            remainingMs: z.number().min(0).max(MAX_TIMER_MS),
        }),
    )
    .max(MAX_TIMERS)
    .refine((timers) => new Set(timers.map((timer) => timer.id)).size === timers.length);

export async function syncTimerPushes(timers: TimerToNotify[]): Promise<void> {
    const device = await requireDevice();

    const parsed = timersSchema.safeParse(timers);
    if (!parsed.success) return;

    const now = Date.now();
    const pushes = parsed.data.map((timer) => ({
        timerId: timer.id,
        sendAt: new Date(now + timer.remainingMs),
        title: "Minutka doběhla",
        body: `${timer.label} · ${timer.recipe.name}`,
        url: `/recipes/${timer.recipe.id}`,
    }));

    await replaceTimerPushes(device.id, pushes, new Date(now + FINISHING_GRACE_MS));
}
