"use client";

import { CountdownChip } from "@/components/recipes/countdown-chip";
import { usePageHasActionBar } from "@/hooks/use-page-has-action-bar";
import { EnablePushButton } from "@/components/timers/enable-push-button";
import { timerLabel, useTimers } from "@/components/timers/timers-provider";
import { cn } from "@/lib/utils";

// Running timers outside cook mode: above the tab bar on phones, bottom right from md. On pages with a bar for
// their main button ("Vařit", "Uložit") above that bar.
export function TimerDock() {
    const { timers, removeTimer, saveSnapshot, cookModeOpen } = useTimers();
    const aboveActionBar = usePageHasActionBar();

    if (cookModeOpen || timers.length === 0) return null;

    return (
        <section
            aria-label="Časovače"
            className={cn(
                "pointer-events-none fixed inset-x-0 z-40 flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] *:pointer-events-auto",
                "transition-[bottom] duration-350 ease-smooth",
                aboveActionBar
                    ? "bottom-[calc(var(--action-bar-clearance)+0.875rem)]"
                    : "bottom-[calc(var(--tab-bar-clearance)+0.875rem)]",
                "md:left-auto md:right-5 md:flex-col md:items-end md:overflow-visible",
                aboveActionBar ? "md:bottom-28" : "md:bottom-5",
            )}
            style={{ viewTransitionName: "timer-dock" }}
        >
            {timers.map((timer) => (
                <CountdownChip
                    key={timer.id}
                    durationMs={timer.durationMs}
                    label={timerLabel(timer)}
                    savedSnapshot={timer.snapshot}
                    onSnapshotChange={(snapshot) => saveSnapshot(timer.id, snapshot)}
                    onDismiss={() => removeTimer(timer.id)}
                />
            ))}
            <EnablePushButton className="shrink-0" />
        </section>
    );
}
