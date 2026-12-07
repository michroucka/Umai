"use client";

import { IconAlarm } from "@tabler/icons-react";
import { useTimers } from "@/components/timers/timers-provider";
import { unlockAlarmChime } from "@/lib/timers/alarm-chime";
import { formatDurationLabel } from "@/lib/timers/durations";

export function stepTimerSource(stepId: number, durationMs: number) {
    return `step:${stepId}:${durationMs}`;
}

export function StepTimeButton({
    text,
    durationMs,
    stepId,
    stepNumber,
    recipe,
    shouldIgnoreTap,
}: {
    text: string;
    durationMs: number;
    stepId: number;
    stepNumber: number;
    recipe: { id: number; name: string };
    shouldIgnoreTap?: () => boolean;
}) {
    const { timers, addTimer } = useTimers();
    const source = stepTimerSource(stepId, durationMs);
    const active = timers.some((timer) => timer.source === source && timer.snapshot.status !== "finished");
    const durationLabel = formatDurationLabel(durationMs);

    function startTimer() {
        if (active || shouldIgnoreTap?.()) return;
        unlockAlarmChime();
        addTimer({ durationMs, label: `Krok ${stepNumber} · ${durationLabel}`, recipe, source });
    }

    return (
        <button
            type="button"
            aria-disabled={active || undefined}
            aria-label={active ? `Časovač ${durationLabel} běží` : `Spustit časovač ${durationLabel}`}
            onClick={startTimer}
            className={`font-semibold underline decoration-yuzu decoration-2 underline-offset-4 ${active ? "text-yuzu" : ""}`}
        >
            <IconAlarm aria-hidden="true" className="mr-[.2em] inline size-[.8em] align-baseline" />
            {text}
        </button>
    );
}
