"use client";

import { usePathname } from "next/navigation";
import { CountdownChip } from "@/components/recipes/countdown-chip";
import { EnablePushButton } from "@/components/timers/enable-push-button";
import { timerLabel, useTimers } from "@/components/timers/timers-provider";
import { cn } from "@/lib/utils";

const RECIPE_DETAIL_PATH = /^\/recipes\/\d+$/;

// Running timers outside cook mode: above the floating tab bar on phones, bottom right from md. On the recipe
// detail they sit above the sticky "Vařit" bar (its button is 4rem tall above 1.125rem of padding on phones).
export function TimerDock() {
    const { timers, removeTimer, saveSnapshot, cookModeOpen } = useTimers();
    const onRecipeDetail = RECIPE_DETAIL_PATH.test(usePathname());

    if (cookModeOpen || timers.length === 0) return null;

    return (
        <section
            aria-label="Časovače"
            className={cn(
                "pointer-events-none fixed inset-x-0 z-40 flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] *:pointer-events-auto",
                "transition-[bottom] duration-350 ease-smooth",
                onRecipeDetail
                    ? "bottom-[calc(var(--tab-bar-clearance)+5.75rem)]"
                    : "bottom-[calc(var(--tab-bar-clearance)+0.875rem)]",
                "md:left-auto md:right-5 md:flex-col md:items-end md:overflow-visible",
                onRecipeDetail ? "md:bottom-26" : "md:bottom-5",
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
