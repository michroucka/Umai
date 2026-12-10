import Link from "next/link";
import { headers } from "next/headers";
import { IconChevronLeft, IconDatabaseExport, IconDevices } from "@tabler/icons-react";
import { ShareSettings } from "@/components/settings/share-settings";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsGroup, settingsRowClass } from "@/components/layout/settings-group";
import { requireDevice } from "@/lib/auth/session";
import { listSubscriptions } from "@/lib/push/push-store";
import { listRecentShareImports } from "@/lib/share/share-imports";
import { hasShareToken } from "@/lib/share/share-tokens";

async function readOrigin() {
    const requestHeaders = await headers();
    const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
    return `${protocol}://${host}`;
}

export default async function ShareSettingsPage() {
    const device = await requireDevice();
    const [origin, hasToken, subscriptions, recentImports] = await Promise.all([
        readOrigin(),
        hasShareToken(device.id),
        listSubscriptions(device.id),
        listRecentShareImports(device.id),
    ]);

    return (
        <PageTransition>
            <div className="mx-auto max-w-[760px] pb-8">
                <header className="flex items-center gap-3 pt-4.5 md:pt-9">
                    <Link
                        href="/"
                        aria-label="Zpět"
                        className="grid size-11 place-items-center rounded-full bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90 md:hidden"
                        transitionTypes={["nav-back"]}
                    >
                        <IconChevronLeft size={22} />
                    </Link>
                    <h1 className="font-serif text-[1.953rem] leading-tight md:text-[2.441rem]">Sdílení do Umai</h1>
                </header>
                <ShareSettings
                    origin={origin}
                    hasToken={hasToken}
                    hasPushSubscription={subscriptions.length > 0}
                    imports={recentImports.map((item) => ({
                        id: item.id,
                        status: item.status,
                        url: item.url,
                        recipeId: item.recipeId,
                        recipeName: item.recipeName,
                        error: item.error,
                    }))}
                />
                {device.isAdmin && (
                    <SettingsGroup title="Správa">
                        <Link href="/settings/devices" className={settingsRowClass}>
                            <IconDevices size={22} />
                            Zařízení
                        </Link>
                        <Link href="/settings/backup" className={settingsRowClass}>
                            <IconDatabaseExport size={22} />
                            Záloha
                        </Link>
                    </SettingsGroup>
                )}
            </div>
        </PageTransition>
    );
}
