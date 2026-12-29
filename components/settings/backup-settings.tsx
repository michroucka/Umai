"use client";

import { useActionState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SettingsGroup } from "@/components/layout/settings-group";
import { restoreBackupAction, type RestoreBackupState } from "@/lib/actions/backup";

const initialState: RestoreBackupState = { status: "idle" };

export function BackupSettings() {
    const [state, formAction, isPending] = useActionState(restoreBackupAction, initialState);

    return (
        <>
            <div>
                <p className="mb-4 text-[1.05rem] leading-[1.45]">
                    Záloha obsahuje recepty, jejich suroviny, postup, štítky a vaření. Fotky jsou jen jmény souborů,
                    samotné soubory jsou ve složce uploads.
                </p>
                <Button size="main" asChild className="w-full md:w-auto">
                    <a href="/settings/backup/download" download>
                        <IconDownload />
                        Stáhnout zálohu
                    </a>
                </Button>
            </div>
            <SettingsGroup title="Obnovit ze zálohy">
                <form action={formAction} className="flex flex-col items-start gap-3.5">
                    <p className="text-[1.05rem] leading-[1.45]">
                        Obnovení jen přidá chybějící recepty. Existující recepty se nepřepíšou ani nesmažou.
                    </p>
                    <input
                        type="file"
                        name="file"
                        accept="application/json,.json"
                        aria-label="Soubor se zálohou"
                        required
                        className="w-full rounded-2xl border-2 border-transparent bg-field p-1.5 font-semibold outline-none file:mr-3 file:h-10 file:rounded-xl file:border-0 file:bg-background file:px-3.5 file:font-bold file:text-foreground focus-visible:border-leaf"
                    />
                    <Button type="submit" variant="secondary" disabled={isPending}>
                        {isPending && <Spinner />}
                        Obnovit ze zálohy
                    </Button>
                    {state.status === "done" && (
                        <p role="status" className="text-[1.05rem] font-bold">
                            Přidáno {state.added}, přeskočeno {state.skipped}.
                        </p>
                    )}
                    {state.status === "error" && (
                        <p role="alert" className="font-semibold text-destructive">
                            {state.message}
                        </p>
                    )}
                </form>
            </SettingsGroup>
        </>
    );
}
