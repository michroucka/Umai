import { sendNotification, setVapidDetails } from "web-push";
import { type PushPayload, sendPushToDevice } from "@/lib/push/send-push";
import { getVapidConfig } from "@/lib/push/vapid";

// A share result is not time-critical, so a phone that was offline for a while should still get it.
const SHARE_PUSH_OPTIONS = { urgency: "normal", TTL: 24 * 60 * 60 } as const;

let vapidConfigured = false;

// Never throws: the share response must not depend on the notification.
export async function notifyShareResult(deviceId: number, payload: PushPayload): Promise<void> {
    try {
        const vapid = getVapidConfig();
        if (!vapid) return;

        if (!vapidConfigured) {
            setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
            vapidConfigured = true;
        }

        await sendPushToDevice(deviceId, payload, (subscription, serializedPayload) =>
            sendNotification(subscription, serializedPayload, SHARE_PUSH_OPTIONS),
        );
    } catch (error) {
        console.error("Sending share notification failed", error);
    }
}
