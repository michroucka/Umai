import { sendNotification, setVapidDetails } from "web-push";
import { TIMER_PUSH_OPTIONS } from "@/lib/push/push-scheduler";
import { type PushPayload, sendPushToDevice } from "@/lib/push/send-push";
import { getVapidConfig } from "@/lib/push/vapid";

let vapidConfigured = false;

export async function notifyShareResult(deviceId: number, payload: PushPayload): Promise<void> {
    const vapid = getVapidConfig();
    if (!vapid) return;

    if (!vapidConfigured) {
        setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
        vapidConfigured = true;
    }

    await sendPushToDevice(deviceId, payload, (subscription, serializedPayload) =>
        sendNotification(subscription, serializedPayload, TIMER_PUSH_OPTIONS),
    );
}
