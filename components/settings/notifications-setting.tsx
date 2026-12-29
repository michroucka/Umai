"use client";

import { IconBell, IconBellOff } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { SettingsGroup, SettingsIcon, SettingsRowText, settingsRowClass } from "@/components/layout/settings-group";
import { usePushNotifications, type PushStatus } from "@/components/timers/use-push-notifications";

const STATUS_TEXT: Record<Exclude<PushStatus, "checking">, { title: string; description: string }> = {
    enabled: {
        title: "Upozornění jsou zapnutá",
        description: "Ozvou se doběhlé minutky a hotové sdílení, i když je aplikace zavřená.",
    },
    available: {
        title: "Upozornění nejsou zapnutá",
        description: "Bez nich se nedozvíš o doběhlé minutce na pozadí ani o hotovém sdíleném receptu.",
    },
    dismissed: {
        title: "Upozornění nejsou zapnutá",
        description: "Bez nich se nedozvíš o doběhlé minutce na pozadí ani o hotovém sdíleném receptu.",
    },
    blocked: {
        title: "Upozornění jsou zablokovaná",
        description: "Povol je pro Umai v nastavení prohlížeče nebo telefonu.",
    },
    unsupported: {
        title: "Upozornění tady nejdou zapnout",
        description: "Na iPhonu fungují jen v aplikaci přidané na plochu.",
    },
};

export function NotificationsSetting() {
    const { status, failed, enable } = usePushNotifications();
    const canEnable = status === "available" || status === "dismissed";

    return (
        <SettingsGroup title="Upozornění">
            <div className={settingsRowClass} aria-busy={status === "checking"}>
                <SettingsIcon Icon={status === "enabled" ? IconBell : IconBellOff} />
                {status === "checking" ? (
                    <SettingsRowText title="Upozornění" />
                ) : (
                    <SettingsRowText title={STATUS_TEXT[status].title} description={STATUS_TEXT[status].description} />
                )}
            </div>
            {canEnable && (
                <Button className="mt-2 ml-15" onClick={enable}>
                    Zapnout upozornění
                </Button>
            )}
            {failed && (
                <p role="alert" className="mt-2 ml-15 font-semibold text-destructive">
                    Upozornění se nepovedlo zapnout.
                </p>
            )}
        </SettingsGroup>
    );
}
