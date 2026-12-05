"use client";

import { useState } from "react";
import { IconAlarmPlus, IconMinus, IconPlus } from "@tabler/icons-react";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CookSheetContent } from "@/components/recipes/cook-sheet";
import { CountdownChip } from "@/components/recipes/countdown-chip";
import { unlockAlarmChime } from "@/lib/timers/alarm-chime";
import { cn } from "@/lib/utils";

const PRESET_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];
const MIN_CUSTOM_MINUTES = 1;
const MAX_CUSTOM_MINUTES = 180;

type CookTimer = { id: number; minutes: number };

// Each timer is its own CountdownChip keyed by id, so a new duration always gets a fresh countdown.
export function CookTimers({ className }: { className?: string }) {
    const [timers, setTimers] = useState<CookTimer[]>([]);
    const [nextTimerId, setNextTimerId] = useState(1);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [customMinutes, setCustomMinutes] = useState(5);

    function addTimer(minutes: number) {
        unlockAlarmChime();
        setTimers((current) => [...current, { id: nextTimerId, minutes }]);
        setNextTimerId((id) => id + 1);
        setPickerOpen(false);
    }

    function removeTimer(id: number) {
        setTimers((current) => current.filter((timer) => timer.id !== id));
    }

    function changeCustomMinutes(minutes: number) {
        setCustomMinutes(Math.min(MAX_CUSTOM_MINUTES, Math.max(MIN_CUSTOM_MINUTES, minutes)));
    }

    return (
        <div className={cn("flex items-center gap-2", className)}>
            {timers.map((timer) => (
                <CountdownChip
                    key={timer.id}
                    durationMs={timer.minutes * 60_000}
                    label={`${timer.minutes} min`}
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
                                onClick={() => addTimer(minutes)}
                            >
                                {minutes} min
                            </Button>
                        ))}
                    </div>
                    <p className="mt-5 mb-2 text-[.85rem] text-rice-dim">Vlastní</p>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 rounded-full bg-ink p-1">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => changeCustomMinutes(customMinutes - 1)}
                                disabled={customMinutes <= MIN_CUSTOM_MINUTES}
                                aria-label="Ubrat minutu"
                            >
                                <IconMinus className="size-5.5" />
                            </Button>
                            <output className="min-w-16 text-center text-xl font-bold tabular-nums">
                                {customMinutes}
                                <span className="block -mt-0.5 text-[.7rem] font-medium text-rice-dim">min</span>
                            </output>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => changeCustomMinutes(customMinutes + 1)}
                                disabled={customMinutes >= MAX_CUSTOM_MINUTES}
                                aria-label="Přidat minutu"
                            >
                                <IconPlus className="size-5.5" />
                            </Button>
                        </div>
                        <Button className="h-14 flex-1" onClick={() => addTimer(customMinutes)}>
                            Spustit
                        </Button>
                    </div>
                </CookSheetContent>
            </Dialog>
        </div>
    );
}
