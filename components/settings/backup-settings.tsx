"use client";

import { useActionState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SettingsGroup, settingsRowClass } from "@/components/layout/settings-group";
import { restoreBackupAction, type RestoreBackupState } from "@/lib/actions/backup";

const initialState: RestoreBackupState = { status: "idle" };

export function BackupSettings() {
    const [state, formAction, isPending] = useActionState(restoreBackupAction, initialState);

    return (
        <>
            <SettingsGroup title="Záloha">
                <a href="/settings/backup/download" download className={settingsRowClass}>
                    <IconDownload size={22} />
                    Stáhnout zálohu
                </a>
                <p className="px-4 py-3.75 text-[0.9rem] leading-normal text-rice-dim">
                    Záloha obsahuje recepty, jejich suroviny, postup, štítky a vaření. Fotky jsou jen jmény souborů,
                    samotné soubory jsou ve složce uploads.
                </p>
            </SettingsGroup>
            <SettingsGroup title="Obnovit ze zálohy">
                <form action={formAction} className="flex flex-col gap-3 px-4 py-3.75">
                    <p className="text-[0.9rem] leading-normal text-rice-dim">
                        Obnovení jen přidá chybějící recepty. Existující recepty se nepřepíšou ani nesmažou.
                    </p>
                    <input
                        type="file"
                        name="file"
                        accept="application/json,.json"
                        aria-label="Soubor se zálohou"
                        required
                        className="text-[0.9rem]"
                    />
                    <div className="flex">
                        <Button type="submit" variant="slate" className="h-11.5 gap-2 px-4" disabled={isPending}>
                            {isPending && <Spinner />}
                            Obnovit ze zálohy
                        </Button>
                    </div>
                    {state.status === "done" && (
                        <p role="status" className="text-sm">
                            Přidáno {state.added}, přeskočeno {state.skipped}.
                        </p>
                    )}
                    {state.status === "error" && (
                        <p role="alert" className="text-sm text-danger">
                            {state.message}
                        </p>
                    )}
                </form>
            </SettingsGroup>
        </>
    );
}
