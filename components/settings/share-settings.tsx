"use client";

import { type ReactNode, useState, useTransition } from "react";
import Link from "next/link";
import {
    IconAlertTriangle,
    IconCheck,
    IconChevronDown,
    IconChevronRight,
    IconClock,
    IconCopy,
    IconKey,
    type Icon,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SettingsGroup, SettingsIcon, settingsRowClass } from "@/components/layout/settings-group";
import { createDeviceShareToken, revokeDeviceShareToken } from "@/lib/actions/share-token";
import type { ShareImportStatus } from "@/db/schema";
import { cn } from "@/lib/utils";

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
    imports: ShareImportListItem[];
};

export function ShareSettings({ origin, hasToken, imports }: ShareSettingsProps) {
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
                <div className="flex flex-col items-start gap-3.5">
                    <p>Token patří jen tomuto zařízení. Zobrazí se jen jednou, hned po vytvoření.</p>
                    {token && <TokenDisplay token={token} />}
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={handleCreate} disabled={isPending}>
                            {isPending ? <Spinner /> : <IconKey />}
                            {tokenExists ? "Vytvořit nový token" : "Vytvořit token"}
                        </Button>
                        {tokenExists && (
                            <Button
                                variant="field"
                                className="text-destructive"
                                onClick={handleRevoke}
                                disabled={isPending}
                            >
                                Zrušit token
                            </Button>
                        )}
                    </div>
                    {failed && (
                        <p role="alert" className="font-semibold text-destructive">
                            Token se nepovedlo změnit.
                        </p>
                    )}
                </div>
            </SettingsGroup>
            <SettingsGroup title="Poslední sdílení">
                {imports.length === 0 ? (
                    <p>Zatím nic nebylo sdíleno.</p>
                ) : (
                    <ul>
                        {imports.map((item) => (
                            <li key={item.id} className={cn(settingsRowClass, "relative")}>
                                <SettingsIcon Icon={STATUS_ICONS[item.status]} />
                                <div className="min-w-0 flex-1">
                                    <p className="text-[1.1rem] leading-tight font-bold wrap-break-word">
                                        <ShareImportStatusLabel item={item} />
                                    </p>
                                    <p className="mt-0.5 truncate text-[.95rem] leading-[1.35]">
                                        {item.url.replace(/^https?:\/\/(www\.)?/, "")}
                                    </p>
                                </div>
                                {item.status === "done" && item.recipeId !== null && (
                                    <IconChevronRight size={22} className="shrink-0" />
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </SettingsGroup>
        </>
    );
}

const STATUS_ICONS: Record<ShareImportStatus, Icon> = {
    queued: IconClock,
    processing: IconClock,
    done: IconCheck,
    failed: IconAlertTriangle,
};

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
                <Link href={`/recipes/${item.recipeId}`} className="after:absolute after:inset-0">
                    {item.recipeName}
                </Link>
            );
        case "failed":
            return <span className="text-destructive">{item.error}</span>;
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
        <div className="flex w-full items-center gap-2.5 rounded-2xl bg-field py-2 pr-2 pl-4">
            <code aria-label="Token" className="min-w-0 flex-1 font-sans font-semibold break-all">
                {token}
            </code>
            <Button variant="secondary" size="icon" aria-label="Zkopírovat token" onClick={handleCopy}>
                {copied ? <IconCheck /> : <IconCopy />}
            </Button>
        </div>
    );
}

function ShortcutGuide({ origin }: { origin: string }) {
    return (
        <SettingsGroup title="Zkratka pro iPhone">
            <ol className="mt-3 grid gap-2.5">
                <GuideStep number={1}>V aplikaci Zkratky vytvoř novou zkratku.</GuideStep>
                <GuideStep number={2}>
                    V nastavení zkratky zapni <strong>Zobrazit ve sdílecím listu</strong> a nech přijímat URL a text.
                </GuideStep>
                <GuideStep number={3}>
                    Přidej akci <strong>Získat URL ze vstupu</strong>.
                </GuideStep>
            </ol>
            <details className="group">
                <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 font-bold text-leaf [&::-webkit-details-marker]:hidden">
                    Další kroky
                    <IconChevronDown size={20} className="transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <ol start={4} className="mt-1 grid gap-2.5">
                    <GuideStep number={4}>
                        Přidej akci <strong>Získat obsah URL</strong> s adresou{" "}
                        <code className={guideCodeClass}>{`${origin}/api/share`}</code>, metodou <strong>POST</strong> a
                        hlavičkou <code className={guideCodeClass}>Authorization: Bearer &lt;token&gt;</code> (token
                        vytvoř níže).
                    </GuideStep>
                    <GuideStep number={5}>
                        Tělo požadavku nastav na JSON s klíčem <code className={guideCodeClass}>url</code> a hodnotou{" "}
                        <strong>URL</strong> z předchozí akce.
                    </GuideStep>
                    <GuideStep number={6}>
                        Přidej akci <strong>Zobrazit výsledek</strong> s hodnotou{" "}
                        <code className={guideCodeClass}>message</code> z odpovědi.
                    </GuideStep>
                </ol>
            </details>
        </SettingsGroup>
    );
}

const guideCodeClass = "rounded-md bg-field px-1.5 py-0.5 font-sans font-semibold break-all";

function GuideStep({ number, children }: { number: number; children: ReactNode }) {
    return (
        <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 text-[1.05rem] leading-[1.4]">
            <span aria-hidden className="font-display text-[1.375rem] leading-[1.2] text-leaf">
                {number}
            </span>
            <span>{children}</span>
        </li>
    );
}
