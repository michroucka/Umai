"use client";

import { useEffect, useEffectEvent } from "react";
import { IconCheck, IconPlayerPauseFilled, IconPlayerPlayFilled, IconX } from "@tabler/icons-react";
import { type CountdownSnapshot, useCountdown } from "@/hooks/use-countdown";
import { unlockAlarmChime } from "@/lib/timers/alarm-chime";
import { formatClock } from "@/lib/timers/durations";
import { cn } from "@/lib/utils";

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
    className,
}: {
    durationMs: number;
    label: string;
    savedSnapshot: CountdownSnapshot;
    onSnapshotChange: (snapshot: CountdownSnapshot) => void;
    onDismiss: () => void;
    className?: string;
}) {
    const { remainingMs, status, start, pause, snapshot } = useCountdown(durationMs, savedSnapshot);
    const isFinished = status === "finished";
    const clock = formatClock(remainingMs);
    // Corben has no tabular digits (its "1" is narrower), so the clock reserves the width of its longest value,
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

    const isPaused = status === "paused" || status === "idle";
    const ActionIcon = isFinished ? IconCheck : isPaused ? IconPlayerPlayFilled : IconPlayerPauseFilled;

    return (
        <div
            className={cn(
                "flex h-16 max-w-full shrink-0 animate-rise items-center rounded-full pr-1",
                isPaused ? "bg-nori-deep text-rice" : "bg-yuzu text-ink",
                isFinished && "animate-ring",
                className,
            )}
        >
            <button
                type="button"
                onClick={handleMainClick}
                aria-label={mainActionLabel}
                className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-full pl-4 min-[360px]:gap-2.5 min-[360px]:pl-5 text-left"
            >
                <span className="max-w-32 min-w-0 flex-1 truncate text-[1.05rem] leading-tight font-bold">{label}</span>
                <span
                    className="text-right font-display text-[1.4rem] leading-tight min-[360px]:text-[1.75rem]"
                    style={{ minWidth: isFinished ? undefined : clockMinWidth }}
                >
                    {isFinished ? "Hotovo" : clock}
                </span>
                <span
                    className={cn(
                        "grid size-11.5 shrink-0 place-items-center rounded-full",
                        isPaused ? "bg-yuzu text-ink" : "bg-ink text-yuzu",
                    )}
                >
                    <ActionIcon className="size-6" />
                </span>
            </button>
            <button
                type="button"
                onClick={onDismiss}
                aria-label={`Zrušit časovač ${label}`}
                className="grid size-11 shrink-0 place-items-center rounded-full"
            >
                <IconX className="size-5" />
            </button>
            <span aria-live="assertive" className="sr-only">
                {isFinished ? `Časovač ${label} doběhl` : ""}
            </span>
        </div>
    );
}
