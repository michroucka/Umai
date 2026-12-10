"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { IconBellOff, IconCheck, IconCopy, IconKey } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { EnablePushButton } from "@/components/timers/enable-push-button";
import { SettingsGroup, settingsRowClass } from "@/components/layout/settings-group";
import { createDeviceShareToken, revokeDeviceShareToken } from "@/lib/actions/share-token";
import type { ShareImportStatus } from "@/db/schema";

export type ShareImportListItem = {
    id: number;
    status: ShareImportStatus;
    url: string;
    recipeId: number | null;
    recipeName: string | null;
    error: string | null;
};

type ShareSettingsProps = {
    origin: string;
    hasToken: boolean;
    hasPushSubscription: boolean;
    imports: ShareImportListItem[];
};

export function ShareSettings({ origin, hasToken, hasPushSubscription, imports }: ShareSettingsProps) {
    const [token, setToken] = useState<string>();
    const [tokenExists, setTokenExists] = useState(hasToken);
    const [isPending, startTransition] = useTransition();
    const [failed, setFailed] = useState(false);

    function handleCreate() {
        setFailed(false);
        startTransition(async () => {
            try {
                const result = await createDeviceShareToken();
                setToken(result.token);
                setTokenExists(true);
            } catch (error) {
                console.error("Creating the share token failed:", error);
                setFailed(true);
            }
        });
    }

    function handleRevoke() {
        setFailed(false);
        startTransition(async () => {
            try {
                await revokeDeviceShareToken();
                setToken(undefined);
                setTokenExists(false);
            } catch (error) {
                console.error("Revoking the share token failed:", error);
                setFailed(true);
            }
        });
    }

    return (
        <>
            <ShortcutGuide origin={origin} />
            <SettingsGroup title="Token pro zkratku">
                <div className="flex flex-col gap-3 px-4 py-3.75">
                    <p className="text-[0.9rem] leading-normal text-rice-dim">
                        Token patří jen tomuto zařízení. Zobrazí se jen jednou, hned po vytvoření.
                    </p>
                    {token && <TokenDisplay token={token} />}
                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant="slate"
                            className="h-11.5 gap-2 px-4"
                            onClick={handleCreate}
                            disabled={isPending}
                        >
                            {isPending ? <Spinner /> : <IconKey />}
                            {tokenExists ? "Vytvořit nový token" : "Vytvořit token"}
                        </Button>
                        {tokenExists && (
                            <Button
                                variant="destructive"
                                className="h-11.5 px-4"
                                onClick={handleRevoke}
                                disabled={isPending}
                            >
                                Zrušit token
                            </Button>
                        )}
                    </div>
                    {failed && (
                        <p role="alert" className="text-sm text-danger">
                            Token se nepovedlo změnit.
                        </p>
                    )}
                </div>
            </SettingsGroup>
            {!hasPushSubscription && (
                <SettingsGroup title="Upozornění">
                    <div className={settingsRowClass}>
                        <IconBellOff size={22} />
                        <div className="min-w-0 flex-1">
                            <p className="font-medium">Upozornění nejsou zapnutá</p>
                            <p className="mt-0.5 text-[0.8rem] leading-[1.4] text-rice-dim">
                                Bez nich se nedozvíš, že je sdílený recept hotový nebo že se nepovedl.
                            </p>
                            <div className="mt-3 flex">
                                <EnablePushButton withLabel />
                            </div>
                        </div>
                    </div>
                </SettingsGroup>
            )}
            <SettingsGroup title="Poslední sdílení">
                {imports.length === 0 ? (
                    <p className="px-4 py-3.75 text-[0.9rem] text-rice-dim">Zatím nic nebylo sdíleno.</p>
                ) : (
                    <ul>
                        {imports.map((item) => (
                            <li key={item.id} className={settingsRowClass}>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[0.95rem] font-medium">
                                        <ShareImportStatusLabel item={item} />
                                    </p>
                                    <p className="mt-0.5 truncate text-[0.8rem] leading-[1.4] text-rice-dim">
                                        {item.url}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </SettingsGroup>
        </>
    );
}

function ShareImportStatusLabel({ item }: { item: ShareImportListItem }) {
    switch (item.status) {
        case "queued":
            return "Ve frontě";
        case "processing":
            return "Zpracovává se";
        case "done":
            return item.recipeId === null ? (
                "Recept smazán"
            ) : (
                <Link href={`/recipes/${item.recipeId}`} className="text-nori-light underline">
                    {item.recipeName}
                </Link>
            );
        case "failed":
            return <span className="text-danger">{item.error}</span>;
    }
}

function TokenDisplay({ token }: { token: string }) {
    const [copied, setCopied] = useState(false);

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(token);
            setCopied(true);
        } catch (error) {
            console.error("Copying the share token failed:", error);
        }
    }

    return (
        <div className="flex items-center gap-2 rounded-xl bg-ink-deep p-3">
            <code aria-label="Token" className="min-w-0 flex-1 font-mono text-[0.85rem] break-all">
                {token}
            </code>
            <Button variant="slate" size="icon" aria-label="Zkopírovat token" onClick={handleCopy}>
                {copied ? <IconCheck /> : <IconCopy />}
            </Button>
        </div>
    );
}

function ShortcutGuide({ origin }: { origin: string }) {
    return (
        <SettingsGroup title="Zkratka pro iPhone">
            <ol className="list-decimal space-y-2.5 py-3.75 pr-4 pl-9 text-[0.92rem] leading-normal">
                <li>V aplikaci Zkratky vytvoř novou zkratku.</li>
                <li>
                    V nastavení zkratky zapni <strong>Zobrazit ve sdílecím listu</strong> a nech přijímat URL a text.
                </li>
                <li>
                    Přidej akci <strong>Získat URL ze vstupu</strong>.
                </li>
                <li>
                    Přidej akci <strong>Získat obsah URL</strong> s adresou{" "}
                    <code className="break-all">{`${origin}/api/share`}</code>, metodou <strong>POST</strong> a
                    hlavičkou <code className="break-all">Authorization: Bearer &lt;token&gt;</code> (token vytvoř
                    níže).
                </li>
                <li>
                    Tělo požadavku nastav na JSON s klíčem <code>url</code> a hodnotou <strong>URL</strong> z předchozí
                    akce.
                </li>
                <li>
                    Přidej akci <strong>Zobrazit výsledek</strong> s hodnotou <code>message</code> z odpovědi.
                </li>
            </ol>
        </SettingsGroup>
    );
}
