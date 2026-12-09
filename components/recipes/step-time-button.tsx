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
            className={`rounded-full px-2 py-0.5 font-semibold text-yuzu whitespace-nowrap ring-1 ring-yuzu/60 ring-inset ${active ? "bg-yuzu-soft" : ""}`}
        >
            <IconAlarm aria-hidden="true" className="mr-[.2em] inline size-[.8em] align-[-0.06em]" />
            {text}
        </button>
    );
}
