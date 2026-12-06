import { WebPushError } from "web-push";
import { deleteSubscriptionByEndpoint, listSubscriptions, takeDueTimerPushes } from "@/lib/push/push-store";

export type PushPayload = { title: string; body: string; url: string; tag: string };
export type SendNotification = (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
) => Promise<unknown>;

const GONE_STATUS_CODES = [404, 410];

export async function sendPushToDevice(deviceId: number, payload: PushPayload, send: SendNotification): Promise<void> {
    const subscriptions = await listSubscriptions(deviceId);
    const serializedPayload = JSON.stringify(payload);

    const results = await Promise.allSettled(
        subscriptions.map(({ endpoint, p256dh, auth }) =>
            send({ endpoint, keys: { p256dh, auth } }, serializedPayload),
        ),
    );

    await Promise.all(
        results.map(async (result, index) => {
            if (result.status === "fulfilled") return;

            const { reason } = result;
            if (reason instanceof WebPushError && GONE_STATUS_CODES.includes(reason.statusCode)) {
                await deleteSubscriptionByEndpoint(subscriptions[index].endpoint);
                return;
            }
            console.error("Sending push notification failed", reason);
        }),
    );
}

export async function sendDueTimerPushes(now: Date, send: SendNotification): Promise<number> {
    const duePushes = await takeDueTimerPushes(now);

    await Promise.all(
        duePushes.map(({ deviceId, timerId, title, body, url }) =>
            sendPushToDevice(deviceId, { title, body, url, tag: `timer-${timerId}` }, send),
        ),
    );

    return duePushes.length;
}
