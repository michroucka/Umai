import { DeviceList } from "@/components/devices/device-list";
import { PairingCodeForm } from "@/components/devices/pairing-code-form";
import { requireAdmin } from "@/lib/auth/session";
import { listDevices } from "@/lib/auth/devices";
import { formatPragueDateTime } from "@/lib/format-date";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsHeader } from "@/components/layout/settings-header";
import { SettingsGroup } from "@/components/layout/settings-group";

export default async function DevicesPage() {
    const currentDevice = await requireAdmin();
    const devices = (await listDevices()).map((device) => ({
        ...device,
        lastSeenLabel: formatPragueDateTime(device.lastSeenAt),
    }));

    return (
        <PageTransition>
            <div className="mx-auto max-w-[760px]">
                <SettingsHeader title="Zařízení" backHref="/settings" />
                <SettingsGroup title="Spárovaná zařízení">
                    <DeviceList devices={devices} currentDeviceId={currentDevice.id} />
                </SettingsGroup>
                <SettingsGroup title="Nové zařízení">
                    <PairingCodeForm />
                </SettingsGroup>
            </div>
        </PageTransition>
    );
}
