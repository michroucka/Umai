"use server";

import { z } from "zod";
import { requireDevice } from "@/lib/auth/session";
import { replaceTimerPushes } from "@/lib/push/push-store";

export type TimerToNotify = {
    id: number;
    label: string;
    recipe: { id: number; name: string };
    remainingMs: number;
};

const MAX_TIMERS = 20;
const MAX_REMAINING_MS = 86_400_000;

const timersSchema = z
    .array(
        z.object({
            id: z.number().int(),
            label: z.string().max(200),
            recipe: z.object({ id: z.number().int(), name: z.string().max(200) }),
            remainingMs: z.number().min(0).max(MAX_REMAINING_MS),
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

    await replaceTimerPushes(device.id, pushes, new Date(now));
}
