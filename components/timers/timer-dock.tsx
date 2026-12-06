"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { CountdownChip } from "@/components/recipes/countdown-chip";
import { FORM_VIEW_PARAM } from "@/lib/recipes/form-view-param";
import { EnablePushButton } from "@/components/timers/enable-push-button";
import { timerLabel, useTimers } from "@/components/timers/timers-provider";
import { cn } from "@/lib/utils";

const RECIPE_DETAIL_PATH = /^\/recipes\/\d+$/;
const RECIPE_EDIT_PATH = /^\/recipes\/\d+\/edit$/;
const NEW_RECIPE_PATH = "/recipes/new";

function usePageHasStickyActionBar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    return (
        RECIPE_DETAIL_PATH.test(pathname) ||
        RECIPE_EDIT_PATH.test(pathname) ||
        (pathname === NEW_RECIPE_PATH && searchParams.has(FORM_VIEW_PARAM))
    );
}

// Running timers outside cook mode: above the floating tab bar on phones, bottom right from md. Above the sticky
// "Vařit" bar on the recipe detail and the "Uložit" bar of the recipe form (their buttons are 4rem tall above
// 1.125rem of padding on phones).
export function TimerDock() {
    const { timers, removeTimer, saveSnapshot, cookModeOpen } = useTimers();
    const aboveActionBar = usePageHasStickyActionBar();

    if (cookModeOpen || timers.length === 0) return null;

    return (
        <section
            aria-label="Časovače"
            className={cn(
                "pointer-events-none fixed inset-x-0 z-40 flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] *:pointer-events-auto",
                "transition-[bottom] duration-350 ease-smooth",
                aboveActionBar
                    ? "bottom-[calc(var(--tab-bar-clearance)+5.75rem)]"
                    : "bottom-[calc(var(--tab-bar-clearance)+0.875rem)]",
                "md:left-auto md:right-5 md:flex-col md:items-end md:overflow-visible",
                aboveActionBar ? "md:bottom-26" : "md:bottom-5",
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
