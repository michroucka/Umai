"use client";

import { IconBell } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/components/timers/use-push-notifications";
import { cn } from "@/lib/utils";

export function EnablePushButton({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
    const { status, failed, enable } = usePushNotifications();

    if (status !== "available") return null;

    return (
        <>
            <Button
                variant="secondary"
                size={withLabel ? "default" : "icon"}
                aria-label="Upozornit i na pozadí"
                onClick={enable}
                className={cn(withLabel ? "h-16 px-5" : "size-16", className)}
            >
                <IconBell />
                {withLabel && "Upozornit i na pozadí"}
            </Button>
            {failed && (
                <p
                    role="alert"
                    className="shrink-0 self-center rounded-full bg-nori-deep px-4 py-2 font-semibold whitespace-nowrap text-rice"
                >
                    Upozornění se nepovedlo zapnout.
                </p>
            )}
        </>
    );
}
