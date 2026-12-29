"use client";

import type { Device } from "@/lib/auth/devices";
import { IconDevices } from "@tabler/icons-react";
import { revokePairedDevice } from "@/lib/actions/revoke-paired-device";
import { useState, useTransition } from "react";
import { RevokeDeviceButton } from "@/components/devices/revoke-device-button";
import { SettingsIcon, SettingsRowText, settingsRowClass } from "@/components/layout/settings-group";
import { cn } from "@/lib/utils";

export type DeviceListItem = Device & { lastSeenLabel: string };

type DeviceListProps = {
    devices: DeviceListItem[];
    currentDeviceId: number;
};

const badgeClass = "rounded-full px-2.5 py-0.5 text-[.875rem] leading-snug whitespace-nowrap";

function DeviceRow({ device, isCurrent }: { device: DeviceListItem; isCurrent: boolean }) {
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string>();

    function handleRevoke(deviceId: number) {
        startTransition(async () => {
            const result = await revokePairedDevice(deviceId);
            setError(result.error);
        });
    }

    return (
        <li className={settingsRowClass}>
            <SettingsIcon Icon={IconDevices} />
            <div className="min-w-0 flex-1">
                <SettingsRowText
                    title={
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="wrap-break-word">{device.name}</span>
                            {device.isAdmin && <span className={cn(badgeClass, "bg-yuzu text-ink")}>Správce</span>}
                            {isCurrent && <span className={cn(badgeClass, "bg-nori text-rice")}>Toto zařízení</span>}
                        </span>
                    }
                    description={`Naposledy: ${device.lastSeenLabel}`}
                />
                {error && (
                    <p role="alert" className="mt-1 font-semibold text-destructive">
                        {error}
                    </p>
                )}
            </div>
            {!isCurrent && (
                <RevokeDeviceButton
                    deviceName={device.name}
                    isPending={isPending}
                    onConfirm={() => handleRevoke(device.id)}
                />
            )}
        </li>
    );
}

export function DeviceList({ devices, currentDeviceId }: DeviceListProps) {
    return (
        <ul>
            {devices.map((device) => (
                <DeviceRow key={device.id} device={device} isCurrent={currentDeviceId === device.id} />
            ))}
        </ul>
    );
}
