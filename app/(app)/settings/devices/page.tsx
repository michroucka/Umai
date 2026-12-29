import { DeviceList } from "@/components/devices/device-list";
import { PairingCodeForm } from "@/components/devices/pairing-code-form";
import { requireAdmin } from "@/lib/auth/session";
import { listDevices } from "@/lib/auth/devices";
import { formatPragueDateTime } from "@/lib/format-date";
import { PageTransition } from "@/components/layout/page-transition";
import { PageSheet } from "@/components/layout/page-sheet";
import { SettingsHeader } from "@/components/layout/settings-header";
import { SettingsContent, SettingsGroup } from "@/components/layout/settings-group";

export default async function DevicesPage() {
    const currentDevice = await requireAdmin();
    const devices = (await listDevices()).map((device) => ({
        ...device,
        lastSeenLabel: formatPragueDateTime(device.lastSeenAt),
    }));

    return (
        <PageTransition>
            <SettingsHeader title="Zařízení" backHref="/settings" />
            <PageSheet>
                <SettingsContent>
                    <SettingsGroup title="Spárovaná zařízení">
                        <DeviceList devices={devices} currentDeviceId={currentDevice.id} />
                    </SettingsGroup>
                    <SettingsGroup title="Nové zařízení">
                        <PairingCodeForm deviceCount={devices.length} />
                    </SettingsGroup>
                </SettingsContent>
            </PageSheet>
        </PageTransition>
    );
}
