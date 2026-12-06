import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { sendNotification, setVapidDetails } from "web-push";
import { sendDueTimerPushes } from "@/lib/push/send-push";
import { getVapidConfig } from "@/lib/push/vapid";

const startedFlag = Symbol.for("umai.pushSchedulerStarted");
const globalWithFlag = globalThis as typeof globalThis & { [startedFlag]?: boolean };

// Android can delay normal-urgency pushes in doze, and a push delivered long after the timer
// ended would only confuse.
export const TIMER_PUSH_OPTIONS = { urgency: "high", TTL: 600 } as const;

export function startPushScheduler(intervalMs = 2000): void {
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return;
    if (globalWithFlag[startedFlag]) return;

    const vapid = getVapidConfig();
    if (!vapid) return;

    try {
        setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
    } catch (error) {
        console.error("Push scheduler not started, VAPID configuration is invalid:", (error as Error).message);
        return;
    }
    globalWithFlag[startedFlag] = true;

    let tickRunning = false;
    const tick = async () => {
        if (tickRunning) return;
        tickRunning = true;
        try {
            await sendDueTimerPushes(new Date(), (subscription, payload) =>
                sendNotification(subscription, payload, TIMER_PUSH_OPTIONS),
            );
        } catch (error) {
            console.error("Push scheduler tick failed", error);
        } finally {
            tickRunning = false;
        }
    };

    setInterval(tick, intervalMs).unref();
}
