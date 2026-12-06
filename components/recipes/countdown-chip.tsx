"use client";

import { useEffect, useEffectEvent } from "react";
import { IconX } from "@tabler/icons-react";
import { type CountdownSnapshot, useCountdown } from "@/hooks/use-countdown";
import { unlockAlarmChime } from "@/lib/timers/alarm-chime";
import { cn } from "@/lib/utils";

function formatClock(ms: number): string {
    const totalSeconds = Math.ceil(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

function snapshotKey(snapshot: CountdownSnapshot) {
    if (snapshot.status === "running") return `running:${snapshot.endsAt}`;
    if (snapshot.status === "paused") return `paused:${snapshot.remainingMs}`;
    return snapshot.status;
}

// The alarm is rung by the timers provider when the reported snapshot is finished, so it survives this chip moving
// between cook mode and the dock.
export function CountdownChip({
    durationMs,
    label,
    savedSnapshot,
    onSnapshotChange,
    onDismiss,
}: {
    durationMs: number;
    label: string;
    savedSnapshot: CountdownSnapshot;
    onSnapshotChange: (snapshot: CountdownSnapshot) => void;
    onDismiss: () => void;
}) {
    const { remainingMs, status, start, pause, snapshot } = useCountdown(durationMs, savedSnapshot);
    const isFinished = status === "finished";
    const clock = formatClock(remainingMs);
    // DM Sans ignores tabular-nums (its "1" is narrower), so the clock reserves the width of its longest value,
    // one ch per character, or the pill would twitch every second.
    const clockMinWidth = `${formatClock(durationMs).length}ch`;

    // `snapshot` is a new object on every tick, so the effect follows its value, not its identity.
    const reportSnapshot = useEffectEvent(() => onSnapshotChange(snapshot));
    const currentSnapshotKey = snapshotKey(snapshot);
    useEffect(() => {
        reportSnapshot();
    }, [currentSnapshotKey]);

    function handleMainClick() {
        if (isFinished) {
            onDismiss();
            return;
        }
        // After a reload the sound is locked again; pausing or continuing unlocks it for timers still running.
        // Not on dismiss: resuming the context there would let a moment of the stopped chime through.
        unlockAlarmChime();
        if (status === "running") pause();
        else start();
    }

    const mainActionLabel = isFinished
        ? `Zavřít časovač ${label}`
        : status === "running"
          ? `Pozastavit časovač ${label}, zbývá ${clock}`
          : `Spustit časovač ${label}, zbývá ${clock}`;

    return (
        <div
            className={cn(
                "flex shrink-0 animate-rise items-center gap-0.5 rounded-full bg-slate p-1 shadow-photo",
                isFinished && "animate-ring bg-yuzu text-ink",
            )}
        >
            <button
                type="button"
                onClick={handleMainClick}
                aria-label={mainActionLabel}
                className="flex items-center gap-2 rounded-full pr-1 text-left"
            >
                <svg viewBox="0 0 40 40" aria-hidden="true" className="size-9.5 -rotate-90">
                    <circle
                        cx="20"
                        cy="20"
                        r="16"
                        fill="none"
                        strokeWidth="3.5"
                        className={isFinished ? "stroke-ink/25" : "stroke-line"}
                    />
                    <circle
                        cx="20"
                        cy="20"
                        r="16"
                        fill="none"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        pathLength={100}
                        strokeDasharray={100}
                        strokeDashoffset={(remainingMs / durationMs) * 100}
                        className={cn(
                            "transition-[stroke-dashoffset] duration-250 ease-linear",
                            isFinished ? "stroke-ink" : "stroke-yuzu",
                        )}
                    />
                </svg>
                <span>
                    <span className={cn("block max-w-24 truncate text-[.7rem]", !isFinished && "text-rice-dim")}>
                        {label}
                    </span>
                    <span
                        className={cn(
                            "block text-[1.05rem] leading-tight font-bold tabular-nums",
                            status === "paused" && "text-rice-dim",
                        )}
                        style={{ minWidth: clockMinWidth }}
                    >
                        {isFinished ? "Hotovo" : clock}
                    </span>
                </span>
            </button>
            <button
                type="button"
                onClick={onDismiss}
                aria-label={`Zrušit časovač ${label}`}
                className={cn("grid size-7.5 place-items-center rounded-full", !isFinished && "text-rice-dim")}
            >
                <IconX className="size-4" />
            </button>
            <span aria-live="assertive" className="sr-only">
                {isFinished ? `Časovač ${label} doběhl` : ""}
            </span>
        </div>
    );
}
