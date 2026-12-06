import Link from "next/link";
import { IconChevronLeft } from "@tabler/icons-react";
import { DeviceList } from "@/components/devices/device-list";
import { PairingCodeForm } from "@/components/devices/pairing-code-form";
import { requireAdmin } from "@/lib/auth/session";
import { listDevices } from "@/lib/auth/devices";
import { formatPragueDateTime } from "@/lib/format-date";
import { PageTransition } from "@/components/layout/page-transition";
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
                <header className="flex items-center gap-3 pt-4.5 md:pt-9">
                    {/* Phones reach settings from the home header, wider screens from the sidebar. */}
                    <Link
                        href="/"
                        aria-label="Zpět"
                        className="grid size-11 place-items-center rounded-full bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90 md:hidden"
                        transitionTypes={["nav-back"]}
                    >
                        <IconChevronLeft size={22} />
                    </Link>
                    <h1 className="font-serif text-[1.953rem] leading-tight md:text-[2.441rem]">Nastavení</h1>
                </header>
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
