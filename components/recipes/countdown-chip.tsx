"use client";

import { useEffect, useRef } from "react";
import { IconX } from "@tabler/icons-react";
import { useCountdown } from "@/hooks/use-countdown";
import { cn } from "@/lib/utils";

function formatClock(ms: number): string {
    const totalSeconds = Math.ceil(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

export function CountdownChip({
    durationMs,
    label,
    onDismiss,
}: {
    durationMs: number;
    label: string;
    onDismiss: () => void;
}) {
    const { remainingMs, status, start, pause } = useCountdown(durationMs);
    const alarmRef = useRef<HTMLAudioElement>(null);
    const isFinished = status === "finished";
    const clock = formatClock(remainingMs);

    // The chip appears when a duration is picked, so it starts right away. `start` is a new function on every
    // render, so listing it would start the countdown again after every pause.
    useEffect(() => {
        start();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const alarm = alarmRef.current;
        if (!isFinished || !alarm) return;
        alarm.currentTime = 0;
        // Browsers may block sound that no tap started; the chip still turns yellow.
        alarm.play().catch(() => {});
        return () => alarm.pause();
    }, [isFinished]);

    function handleMainClick() {
        if (isFinished) onDismiss();
        else if (status === "running") pause();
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
            <audio ref={alarmRef} src="/alarm.mp3" preload="auto" />
        </div>
    );
}
