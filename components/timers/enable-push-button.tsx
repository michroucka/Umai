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
                variant="slate"
                size={withLabel ? "default" : "icon"}
                aria-label="Upozornit i na pozadí"
                onClick={enable}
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
