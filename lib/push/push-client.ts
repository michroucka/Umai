import { savePushSubscription } from "@/lib/actions/save-push-subscription";
import type { TimerToNotify } from "@/lib/actions/sync-timer-pushes";
import type { Timer } from "@/lib/timers/timer-storage";

export function urlBase64ToUint8Array(base64: string) {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const standardBase64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(standardBase64), (char) => char.charCodeAt(0));
}

export function isPushSupported() {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** With notifications on, the push announces a finished timer, so the app stays silent instead of ringing too. */
export function areNotificationsEnabled() {
    return isPushSupported() && Notification.permission === "granted";
}

export async function registerServiceWorker() {
    if (!isPushSupported()) return null;
    try {
        return await navigator.serviceWorker.register("/sw.js");
    } catch (error) {
        console.error("Service worker registration failed:", error);
        return null;
    }
}

export async function subscribeToPush(publicKey: string) {
    // A freshly registered worker may not be active yet on the first tap.
    const registration = await navigator.serviceWorker.ready;
    const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        }));
    const { endpoint, keys } = subscription.toJSON();
    const result = await savePushSubscription({
        endpoint: endpoint ?? "",
        p256dh: keys?.p256dh ?? "",
        auth: keys?.auth ?? "",
    });
    if (result.error) throw new Error(result.error);
}

// iOS can silently drop a push subscription while notification permission stays granted, and Safari doesn't fire
// `pushsubscriptionchange`, so the app never finds out. On every app open, if permission is granted, quietly
// re-save the subscription or subscribe again. Never asks for permission here: that would pop a dialog without
// a user gesture.
export async function healPushSubscription(publicKey: string) {
    if (!isPushSupported() || Notification.permission !== "granted") return;
    try {
        await subscribeToPush(publicKey);
    } catch (error) {
        console.error("Push re-subscribe failed:", error);
    }
}

export async function closeTimerNotification(timerId: number) {
    if (!("serviceWorker" in navigator)) return;
    try {
        const registration = await navigator.serviceWorker.getRegistration();
        const notifications = (await registration?.getNotifications({ tag: `timer-${timerId}` })) ?? [];
        for (const notification of notifications) notification.close();
    } catch (error) {
        console.error("Closing the timer notification failed:", error);
    }
}

// A timer restored from storage after the app was closed can still say "running" with its end in
// the past. Its push was already sent (or is still kept as due on the server), so syncing it again
// would send a second notification.
export function timersToNotify(timers: Timer[], now: number): TimerToNotify[] {
    return timers.flatMap((timer) =>
        timer.snapshot.status === "running" && timer.snapshot.endsAt > now
            ? [
                  {
                      id: timer.id,
                      label: timer.label,
                      recipe: timer.recipe,
                      remainingMs: timer.snapshot.endsAt - now,
                  },
              ]
            : [],
    );
}
