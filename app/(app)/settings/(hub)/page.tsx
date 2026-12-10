import { headers } from "next/headers";
import { IconDatabaseExport, IconDevices, IconShare } from "@tabler/icons-react";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsHeader } from "@/components/layout/settings-header";
import { SettingsGroup, SettingsLinkRow } from "@/components/layout/settings-group";
import { NotificationsSetting } from "@/components/settings/notifications-setting";
import { ShakeToUndoTip } from "@/components/settings/shake-to-undo-tip";
import { isIPhone } from "@/lib/auth/device-name";
import { requireDevice } from "@/lib/auth/session";

export default async function SettingsPage() {
    const device = await requireDevice();
    const showShakeToUndoTip = isIPhone((await headers()).get("user-agent"));

    return (
        <PageTransition>
            <div className="mx-auto max-w-[760px] pb-8">
                <SettingsHeader title="Nastavení" backHref="/" />
                <NotificationsSetting />
                {showShakeToUndoTip && <ShakeToUndoTip />}
                <SettingsGroup title="Recepty">
                    <SettingsLinkRow
                        href="/settings/share"
                        icon={<IconShare size={22} />}
                        title="Sdílení do Umai"
                        description="Zkratka pro iPhone a poslední sdílení"
                    />
                </SettingsGroup>
                {device.isAdmin && (
                    <SettingsGroup title="Správa">
                        <SettingsLinkRow
                            href="/settings/devices"
                            icon={<IconDevices size={22} />}
                            title="Zařízení"
                            description="Spárovaná zařízení a párovací kódy"
                        />
                        <SettingsLinkRow
                            href="/settings/backup"
                            icon={<IconDatabaseExport size={22} />}
                            title="Záloha"
                            description="Stažení a obnovení receptů"
                        />
                    </SettingsGroup>
                )}
            </div>
        </PageTransition>
    );
}
