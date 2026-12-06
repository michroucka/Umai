"use client";

import { useEffect, useState } from "react";
import { IconBell } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useTimers } from "@/components/timers/timers-provider";
import { isPushSupported, subscribeToPush } from "@/lib/push/push-client";
import { cn } from "@/lib/utils";

type PushButtonState = "checking" | "available" | "hidden";

export function EnablePushButton({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
    const { pushPublicKey } = useTimers();
    const [state, setState] = useState<PushButtonState>("checking");
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        async function checkAvailability() {
            if (pushPublicKey === null || !isPushSupported() || Notification.permission === "denied") {
                return "hidden";
            }
            const registration = await navigator.serviceWorker.ready;
            return (await registration.pushManager.getSubscription()) ? "hidden" : "available";
        }
        checkAvailability()
            .catch(() => "hidden" as const)
            .then((result) => {
                if (!cancelled) setState(result);
            });
        return () => {
            cancelled = true;
        };
    }, [pushPublicKey]);

    // iOS only shows the permission prompt for a call made synchronously in the tap, so nothing is awaited before it.
    function handleClick() {
        if (pushPublicKey === null) return;
        setFailed(false);
        void Notification.requestPermission()
            .then(async (permission) => {
                if (permission === "granted") await subscribeToPush(pushPublicKey);
                setState("hidden");
            })
            .catch((error) => {
                console.error("Enabling push notifications failed:", error);
                setFailed(true);
            });
    }

    if (state !== "available") return null;

    return (
        <>
            <Button
                variant="slate"
                size={withLabel ? "default" : "icon"}
                aria-label="Upozornit i na pozadí"
                onClick={handleClick}
                className={cn(withLabel ? "h-11.5 gap-2 px-4 text-[.95rem]" : "size-11.5", className)}
            >
                <IconBell />
                {withLabel && "Upozornit i na pozadí"}
            </Button>
            {failed && (
                <p role="alert" className="shrink-0 self-center text-sm whitespace-nowrap text-danger">
                    Upozornění se nepovedlo zapnout.
                </p>
            )}
        </>
    );
}
