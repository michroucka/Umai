import { and, desc, eq, gt, inArray, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions, timerPushes } from "@/db/schema";

export type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth: string };
export type TimerPushInput = { timerId: number; sendAt: Date; title: string; body: string; url: string };

const MAX_SUBSCRIPTIONS_PER_DEVICE = 5;

export async function saveSubscription(deviceId: number, keys: PushSubscriptionKeys): Promise<void> {
    db.transaction((tx) => {
        tx.insert(pushSubscriptions)
            .values({ deviceId, ...keys })
            .onConflictDoUpdate({
                target: pushSubscriptions.endpoint,
                set: { deviceId, p256dh: keys.p256dh, auth: keys.auth },
            })
            .run();

        const subscriptionIds = tx
            .select({ id: pushSubscriptions.id })
            .from(pushSubscriptions)
            .where(eq(pushSubscriptions.deviceId, deviceId))
            .orderBy(desc(pushSubscriptions.createdAt), desc(pushSubscriptions.id))
            .all()
            .map((row) => row.id);
        const staleIds = subscriptionIds.slice(MAX_SUBSCRIPTIONS_PER_DEVICE);
        if (staleIds.length > 0) {
            tx.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, staleIds)).run();
        }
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

// Due rows of other timers stay: a timer that just finished drops out of the client's running
// list before the scheduler sends its push. A timer id in the incoming list is authoritative
// even when a due row has it, because the client reuses ids for new timers.
export async function replaceTimerPushes(deviceId: number, pushes: TimerPushInput[], cutoff: Date): Promise<void> {
    const incomingTimerIds = pushes.map((push) => push.timerId);

    db.transaction((tx) => {
        const notKeptDueRow =
            incomingTimerIds.length > 0
                ? or(gt(timerPushes.sendAt, cutoff), inArray(timerPushes.timerId, incomingTimerIds))
                : gt(timerPushes.sendAt, cutoff);
        tx.delete(timerPushes)
            .where(and(eq(timerPushes.deviceId, deviceId), notKeptDueRow))
            .run();

        for (const push of pushes) {
            tx.insert(timerPushes)
                .values({ deviceId, ...push })
                .onConflictDoUpdate({
                    target: [timerPushes.deviceId, timerPushes.timerId],
                    set: { sendAt: push.sendAt, title: push.title, body: push.body, url: push.url },
                })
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
