"use client";

import { IconBell, IconBellOff } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { SettingsGroup, settingsRowClass } from "@/components/layout/settings-group";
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
                {status === "enabled" ? <IconBell size={22} /> : <IconBellOff size={22} />}
                <div className="min-w-0 flex-1">
                    {status === "checking" ? (
                        <p className="font-medium">Upozornění</p>
                    ) : (
                        <>
                            <p className="font-medium">{STATUS_TEXT[status].title}</p>
                            <p className="mt-0.5 text-[0.8rem] leading-[1.4] text-rice-dim">
                                {STATUS_TEXT[status].description}
                            </p>
                        </>
                    )}
                    {canEnable && (
                        <Button variant="slate" className="mt-3 h-11.5 gap-2 px-4 text-[.95rem]" onClick={enable}>
                            <IconBell />
                            Zapnout upozornění
                        </Button>
                    )}
                    {failed && (
                        <p role="alert" className="mt-2 text-sm text-danger">
                            Upozornění se nepovedlo zapnout.
                        </p>
                    )}
                </div>
            </div>
        </SettingsGroup>
    );
}
