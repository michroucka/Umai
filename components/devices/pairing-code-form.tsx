"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconPlus, IconShieldCheck } from "@tabler/icons-react";
import { SettingsIcon, SettingsRowText, settingsRowClass } from "@/components/layout/settings-group";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { createDevicePairingCode, type CreateDevicePairingCodeState } from "@/lib/actions/create-device-pairing-code";
import { cn } from "@/lib/utils";

const NEW_DEVICE_CHECK_MS = 5_000;

function formatTime(date: Date) {
    return date.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
}

type PairingCodeState = CreateDevicePairingCodeState & { deviceCountAtCreation?: number };

export function PairingCodeForm({ deviceCount }: { deviceCount: number }) {
    const [state, formAction, isPending] = useActionState(
        async (previousState: PairingCodeState, formData: FormData): Promise<PairingCodeState> => ({
            ...(await createDevicePairingCode(previousState, formData)),
            deviceCountAtCreation: deviceCount,
        }),
        {},
    );
    // A new device in the list means the code has been used.
    const isCodeUsed = deviceCount > (state.deviceCountAtCreation ?? deviceCount);

    return (
        <form action={formAction}>
            <label htmlFor="pairing-code-is-admin" className={cn(settingsRowClass, "cursor-pointer")}>
                <SettingsIcon Icon={IconShieldCheck} />
                <SettingsRowText
                    title="Kód pro správce"
                    description="Nové zařízení bude moct párovat a odebírat další"
                />
                <Checkbox id="pairing-code-is-admin" name="isAdmin" disabled={isPending} className="size-7" />
            </label>
            {state.code && state.expiresAt && !isCodeUsed && (
                <PairingCode key={state.code} code={state.code} expiresAt={state.expiresAt} isAdmin={state.isAdmin} />
            )}
            <Button type="submit" variant="secondary" disabled={isPending} className="mt-3.5">
                {isPending ? <Spinner /> : <IconPlus />}
                Vytvořit nový kód
            </Button>
        </form>
    );
}

function PairingCode({ code, expiresAt, isAdmin }: { code: string; expiresAt: Date; isAdmin?: boolean }) {
    const router = useRouter();
    const [isExpired, setIsExpired] = useState(false);

    useEffect(() => {
        if (isExpired) return;
        const interval = setInterval(() => {
            if (Date.now() >= expiresAt.getTime()) setIsExpired(true);
            else router.refresh();
        }, NEW_DEVICE_CHECK_MS);
        return () => clearInterval(interval);
    }, [router, expiresAt, isExpired]);

    if (isExpired) return null;

    return (
        <section
            aria-labelledby="pairing-code-title"
            className="mt-3 animate-rise rounded-[1.625rem] bg-yuzu px-5 pt-4.5 pb-5 text-ink"
        >
            <h3 id="pairing-code-title" className="text-[1.25rem] leading-tight font-extrabold">
                {isAdmin ? "Párovací kód pro správce" : "Párovací kód"}
            </h3>
            <p className="mt-1 mb-3">Zadej ho na novém zařízení. Platí jednou, do {formatTime(expiresAt)}.</p>
            <p
                role="status"
                className="text-center font-display text-[clamp(1.6rem,8.6vw,2.45rem)] leading-tight tracking-[.02em] whitespace-nowrap"
            >
                {code}
            </p>
        </section>
    );
}
