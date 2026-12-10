"use client";

import { useEffect, useState } from "react";
import { useTimers } from "@/components/timers/timers-provider";
import { isPushSupported, subscribeToPush } from "@/lib/push/push-client";

/**
 * - `unsupported`: no VAPID key on the server, or a browser without push (on iOS outside the home screen app)
 * - `dismissed`: the permission prompt was closed without an answer, so it can be asked again
 */
export type PushStatus = "checking" | "unsupported" | "blocked" | "available" | "dismissed" | "enabled";

export function usePushNotifications() {
    const { pushPublicKey } = useTimers();
    const [status, setStatus] = useState<PushStatus>("checking");
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        async function checkStatus(): Promise<PushStatus> {
            if (pushPublicKey === null || !isPushSupported()) return "unsupported";
            if (Notification.permission === "denied") return "blocked";
            const registration = await navigator.serviceWorker.ready;
            return (await registration.pushManager.getSubscription()) ? "enabled" : "available";
        }
        checkStatus()
            .catch(() => "unsupported" as const)
            .then((result) => {
                if (!cancelled) setStatus(result);
            });
        return () => {
            cancelled = true;
        };
    }, [pushPublicKey]);

    // iOS only shows the permission prompt for a call made synchronously in the tap, so nothing is awaited before it.
    function enable() {
        if (pushPublicKey === null) return;
        setFailed(false);
        void Notification.requestPermission()
            .then(async (permission) => {
                if (permission === "granted") {
                    await subscribeToPush(pushPublicKey);
                    setStatus("enabled");
                } else {
                    setStatus(permission === "denied" ? "blocked" : "dismissed");
                }
            })
            .catch((error) => {
                console.error("Enabling push notifications failed:", error);
                setFailed(true);
            });
    }

    return { status, failed, enable };
}
