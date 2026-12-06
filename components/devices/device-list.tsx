"use client";

import type { Device } from "@/lib/auth/devices";
import { IconDevices } from "@tabler/icons-react";
import { revokePairedDevice } from "@/lib/actions/revoke-paired-device";
import { useState, useTransition } from "react";
import { RevokeDeviceButton } from "@/components/devices/revoke-device-button";
import { settingsRowClass } from "@/components/layout/settings-group";

export type DeviceListItem = Device & { lastSeenLabel: string };

type DeviceListProps = {
    devices: DeviceListItem[];
    currentDeviceId: number;
};

const tagClass = "rounded-full px-2 py-0.5 text-[0.72rem] font-bold";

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
            <IconDevices size={22} />
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium wrap-break-word">{device.name}</span>
                    {device.isAdmin && <span className={`${tagClass} bg-yuzu-soft text-yuzu`}>Správce</span>}
                    {isCurrent && <span className={`${tagClass} bg-nori text-rice`}>Toto zařízení</span>}
                </p>
                <p className="mt-0.5 text-[0.8rem] leading-[1.4] text-rice-dim">Naposledy: {device.lastSeenLabel}</p>
                {error && (
                    <p role="alert" className="mt-1 text-[0.8rem] text-danger">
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
