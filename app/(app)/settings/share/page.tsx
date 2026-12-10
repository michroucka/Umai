import Link from "next/link";
import { headers } from "next/headers";
import { IconDatabaseExport, IconDevices } from "@tabler/icons-react";
import { ShareSettings } from "@/components/settings/share-settings";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsHeader } from "@/components/layout/settings-header";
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
                <SettingsHeader title="Sdílení do Umai" backHref="/" />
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
