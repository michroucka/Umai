"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IconAlarmPlus, IconMinus, IconPlus } from "@tabler/icons-react";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CookSheetContent } from "@/components/recipes/cook-sheet";
import { CountdownChip } from "@/components/recipes/countdown-chip";
import { EnablePushButton } from "@/components/timers/enable-push-button";
import { timerLabel, useTimers } from "@/components/timers/timers-provider";
import { useHoldRepeat } from "@/hooks/use-hold-repeat";
import { unlockAlarmChime } from "@/lib/timers/alarm-chime";
import {
    MAX_CUSTOM_SECONDS,
    MIN_CUSTOM_SECONDS,
    TAP_STEP_SECONDS,
    holdStepSeconds,
    stepCustomSeconds,
} from "@/lib/timers/custom-duration";
import { formatClock, formatDurationLabel } from "@/lib/timers/durations";
import { cn } from "@/lib/utils";

function StepperButton({
    direction,
    disabled,
    label,
    onStep,
    children,
}: {
    direction: 1 | -1;
    disabled: boolean;
    label: string;
    onStep: (direction: 1 | -1, stepSeconds: number) => void;
    children: ReactNode;
}) {
    const holdProps = useHoldRepeat(
        (repeatIndex) => onStep(direction, holdStepSeconds(repeatIndex)),
        () => onStep(direction, TAP_STEP_SECONDS),
        disabled,
    );
    return (
        <Button
            variant="ghost"
            size="icon"
            className="touch-manipulation select-none [-webkit-touch-callout:none]"
            {...holdProps}
            disabled={disabled}
            aria-label={label}
        >
            {children}
        </Button>
    );
}

const PRESET_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];

// Cook mode shows every running timer here (also those from other recipes), so the dock hides meanwhile.
export function CookTimers({ recipe, className }: { recipe: { id: number; name: string }; className?: string }) {
    const { timers, addTimer, removeTimer, saveSnapshot, setCookModeOpen } = useTimers();
    const [pickerOpen, setPickerOpen] = useState(false);
    const [customSeconds, setCustomSeconds] = useState(300);

    useEffect(() => {
        setCookModeOpen(true);
        return () => setCookModeOpen(false);
    }, [setCookModeOpen]);

    function startTimer(durationMs: number, label: string) {
        unlockAlarmChime();
        addTimer({
            durationMs,
            label,
            recipe: { id: recipe.id, name: recipe.name },
        });
        setPickerOpen(false);
    }

    function stepCustom(direction: 1 | -1, stepSeconds: number) {
        setCustomSeconds((seconds) => stepCustomSeconds(seconds, direction, stepSeconds));
    }

    return (
        <div className={cn("flex items-center gap-2", className)}>
            {timers.map((timer) => (
                <CountdownChip
                    key={timer.id}
                    durationMs={timer.durationMs}
                    label={timerLabel(timer, recipe.id)}
                    savedSnapshot={timer.snapshot}
                    onSnapshotChange={(snapshot) => saveSnapshot(timer.id, snapshot)}
                    onDismiss={() => removeTimer(timer.id)}
                />
            ))}
            <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
                <DialogTrigger asChild>
                    <Button variant="slate" className="h-11.5 shrink-0 gap-2 px-4 text-[.95rem]">
                        <IconAlarmPlus />
                        Časovač
                    </Button>
                </DialogTrigger>
                <CookSheetContent title="Časovač" description="Kolik minut?">
                    <div className="mt-3 grid grid-cols-3 gap-2">
                        {PRESET_MINUTES.map((minutes) => (
                            <Button
                                key={minutes}
                                variant="slate"
                                className="h-14 bg-ink text-lg tabular-nums hover:bg-slate-hi"
                                onClick={() => startTimer(minutes * 60_000, formatDurationLabel(minutes * 60_000))}
                            >
                                {minutes} min
                            </Button>
                        ))}
                    </div>
                    <p className="mt-5 mb-2 text-[.85rem] text-rice-dim">Vlastní</p>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 rounded-full bg-ink p-1">
                            <StepperButton
                                direction={-1}
                                disabled={customSeconds <= MIN_CUSTOM_SECONDS}
                                label="Ubrat čas"
                                onStep={stepCustom}
                            >
                                <IconMinus className="size-5.5" />
                            </StepperButton>
                            <output className="min-w-16 text-center text-xl font-bold tabular-nums">
                                {formatClock(customSeconds * 1000)}
                            </output>
                            <StepperButton
                                direction={1}
                                disabled={customSeconds >= MAX_CUSTOM_SECONDS}
                                label="Přidat čas"
                                onStep={stepCustom}
                            >
                                <IconPlus className="size-5.5" />
                            </StepperButton>
                        </div>
                        <Button
                            className="h-14 flex-1"
                            onClick={() => {
                                const durationMs = customSeconds * 1000;
                                startTimer(durationMs, formatDurationLabel(durationMs));
                            }}
                        >
                            Spustit
                        </Button>
                    </div>
                </CookSheetContent>
            </Dialog>
            <EnablePushButton withLabel className="shrink-0" />
        </div>
    );
}
