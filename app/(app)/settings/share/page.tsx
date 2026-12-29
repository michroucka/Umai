import { headers } from "next/headers";
import { ShareSettings } from "@/components/settings/share-settings";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsContent } from "@/components/layout/settings-group";
import { PageSheet } from "@/components/layout/page-sheet";
import { SettingsHeader } from "@/components/layout/settings-header";
import { requireDevice } from "@/lib/auth/session";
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
    const [origin, hasToken, recentImports] = await Promise.all([
        readOrigin(),
        hasShareToken(device.id),
        listRecentShareImports(device.id),
    ]);

    return (
        <PageTransition>
            <SettingsHeader title="Sdílení do Umai" backHref="/settings" />
            <PageSheet>
                <SettingsContent>
                    <ShareSettings
                        origin={origin}
                        hasToken={hasToken}
                        imports={recentImports.map((item) => ({
                            id: item.id,
                            status: item.status,
                            url: item.url,
                            recipeId: item.recipeId,
                            recipeName: item.recipeName,
                            error: item.error,
                        }))}
                    />
                </SettingsContent>
            </PageSheet>
        </PageTransition>
    );
}
