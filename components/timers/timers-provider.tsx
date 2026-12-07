"use client";

import { createContext, type ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CountdownSnapshot } from "@/hooks/use-countdown";
import { useTimerPushSync } from "@/hooks/use-timer-push-sync";
import {
    areNotificationsEnabled,
    closeTimerNotification,
    healPushSubscription,
    registerServiceWorker,
} from "@/lib/push/push-client";
import { playAlarmChime } from "@/lib/timers/alarm-chime";
import { readStoredTimers, sameSnapshot, type Timer, writeStoredTimers } from "@/lib/timers/timer-storage";

export type NewTimer = Pick<Timer, "durationMs" | "label" | "recipe" | "source">;

type TimersContextValue = {
    timers: Timer[];
    addTimer: (timer: NewTimer) => void;
    removeTimer: (id: number) => void;
    saveSnapshot: (id: number, snapshot: CountdownSnapshot) => void;
    cookModeOpen: boolean;
    setCookModeOpen: (open: boolean) => void;
    pushPublicKey: string | null;
};

const TimersContext = createContext<TimersContextValue | null>(null);

export function useTimers() {
    const context = useContext(TimersContext);
    if (!context) throw new Error("useTimers needs a TimersProvider above it");
    return context;
}

/** The chip label: the duration, plus the recipe name when the timer belongs to another recipe than the one shown. */
export function timerLabel(timer: Timer, shownRecipeId?: number) {
    return timer.recipe.id === shownRecipeId ? timer.label : `${timer.label} · ${timer.recipe.name}`;
}

function subscribeToNothing() {
    return () => {};
}

function loadTimers() {
    return typeof window === "undefined" ? [] : readStoredTimers(window.localStorage);
}

// Timers live here, above the pages, so they keep running when cook mode closes or the page changes. Each chip
// owns its countdown and reports its snapshot back; the list is saved to localStorage so a killed app resumes it.
export function TimersProvider({
    children,
    pushPublicKey = null,
}: {
    children: ReactNode;
    pushPublicKey?: string | null;
}) {
    const [timers, setTimers] = useState<Timer[]>(loadTimers);
    const [cookModeOpen, setCookModeOpen] = useState(false);
    // The server renders no timers, so the restored ones may only show after hydration.
    const hydrated = useSyncExternalStore(
        subscribeToNothing,
        () => true,
        () => false,
    );
    // The alarm belongs to the timer, not to a chip, so it keeps ringing (and rings only once) when the chip moves
    // between cook mode and the dock.
    const stopAlarmById = useRef(new Map<number, () => void>());

    useEffect(() => {
        writeStoredTimers(window.localStorage, timers);
        const notificationRings = pushPublicKey !== null && areNotificationsEnabled();
        for (const timer of timers) {
            if (timer.snapshot.status === "finished" && !stopAlarmById.current.has(timer.id)) {
                stopAlarmById.current.set(timer.id, notificationRings ? () => {} : playAlarmChime());
            }
        }
    }, [timers, pushPublicKey]);

    useEffect(() => {
        const alarms = stopAlarmById.current;
        return () => {
            for (const stopAlarm of alarms.values()) stopAlarm();
            alarms.clear();
        };
    }, []);

    useEffect(() => {
        if (pushPublicKey === null) return;
        void registerServiceWorker().then((registration) => {
            if (registration) void healPushSubscription(pushPublicKey);
        });
    }, [pushPublicKey]);

    useTimerPushSync(timers, pushPublicKey !== null);

    function addTimer(timer: NewTimer) {
        setTimers((current) => {
            const id = Math.max(0, ...current.map((existing) => existing.id)) + 1;
            const snapshot: CountdownSnapshot = { status: "running", endsAt: Date.now() + timer.durationMs };
            return [...current, { ...timer, id, snapshot }];
        });
    }

    function removeTimer(id: number) {
        stopAlarmById.current.get(id)?.();
        stopAlarmById.current.delete(id);
        if (pushPublicKey !== null) void closeTimerNotification(id);
        setTimers((current) => current.filter((timer) => timer.id !== id));
    }

    function saveSnapshot(id: number, snapshot: CountdownSnapshot) {
        setTimers((current) => {
            const timer = current.find((candidate) => candidate.id === id);
            if (!timer || sameSnapshot(timer.snapshot, snapshot)) return current;
            return current.map((candidate) => (candidate.id === id ? { ...candidate, snapshot } : candidate));
        });
    }

    const value: TimersContextValue = {
        timers: hydrated ? timers : [],
        addTimer,
        removeTimer,
        saveSnapshot,
        cookModeOpen,
        setCookModeOpen,
        pushPublicKey,
    };

    return <TimersContext.Provider value={value}>{children}</TimersContext.Provider>;
}
