"use client";

import { useEffect, useRef } from "react";
import { syncTimerPushes } from "@/lib/actions/sync-timer-pushes";
import { timersToNotify } from "@/lib/push/push-client";
import type { Timer } from "@/lib/timers/timer-storage";

/** Tells the server which timers are running, so it can push when they end. Syncs only when that set or an end time changes. */
export function useTimerPushSync(timers: Timer[], enabled: boolean) {
    const latestTimers = useRef(timers);
    useEffect(() => {
        latestTimers.current = timers;
    });

    const runningTimersKey = JSON.stringify(
        timers.flatMap((timer) => (timer.snapshot.status === "running" ? [[timer.id, timer.snapshot.endsAt]] : [])),
    );

    useEffect(() => {
        if (!enabled) return;
        // Offline or expired session: the next change syncs again.
        syncTimerPushes(timersToNotify(latestTimers.current, Date.now())).catch(() => {});
    }, [enabled, runningTimersKey]);
}
