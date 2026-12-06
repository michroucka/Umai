import { and, eq, gt, lte } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions, timerPushes } from "@/db/schema";

export type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth: string };
export type TimerPushInput = { timerId: number; sendAt: Date; title: string; body: string; url: string };

export async function saveSubscription(deviceId: number, keys: PushSubscriptionKeys): Promise<void> {
    await db
        .insert(pushSubscriptions)
        .values({ deviceId, ...keys })
        .onConflictDoUpdate({
            target: pushSubscriptions.endpoint,
            set: { deviceId, p256dh: keys.p256dh, auth: keys.auth },
        });
}

export async function deleteSubscription(deviceId: number, endpoint: string): Promise<void> {
    await db
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.deviceId, deviceId), eq(pushSubscriptions.endpoint, endpoint)));
}

export async function deleteSubscriptionByEndpoint(endpoint: string): Promise<void> {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

export async function listSubscriptions(deviceId: number): Promise<PushSubscriptionKeys[]> {
    return db
        .select({
            endpoint: pushSubscriptions.endpoint,
            p256dh: pushSubscriptions.p256dh,
            auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.deviceId, deviceId));
}

// Due rows stay: a timer that just finished drops out of the client's running list
// before the scheduler sends its push.
export async function replaceTimerPushes(deviceId: number, pushes: TimerPushInput[], now: Date): Promise<void> {
    db.transaction((tx) => {
        tx.delete(timerPushes)
            .where(and(eq(timerPushes.deviceId, deviceId), gt(timerPushes.sendAt, now)))
            .run();

        const dueTimerIds = tx
            .select({ timerId: timerPushes.timerId })
            .from(timerPushes)
            .where(eq(timerPushes.deviceId, deviceId))
            .all()
            .map((row) => row.timerId);
        const newPushes = pushes.filter((push) => !dueTimerIds.includes(push.timerId));

        if (newPushes.length > 0) {
            tx.insert(timerPushes)
                .values(newPushes.map((push) => ({ deviceId, ...push })))
                .run();
        }
    });
}

// Deleted before sending on purpose: a failed send loses that push instead of risking duplicates.
export async function takeDueTimerPushes(now: Date): Promise<(TimerPushInput & { deviceId: number })[]> {
    return db.transaction((tx) => {
        const due = tx.select().from(timerPushes).where(lte(timerPushes.sendAt, now)).all();

        if (due.length > 0) {
            tx.delete(timerPushes).where(lte(timerPushes.sendAt, now)).run();
        }

        return due.map(({ deviceId, timerId, sendAt, title, body, url }) => ({
            deviceId,
            timerId,
            sendAt,
            title,
            body,
            url,
        }));
    });
}
