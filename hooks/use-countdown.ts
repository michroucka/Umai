import { useEffect, useState } from "react";

export type CountdownStatus = "idle" | "running" | "paused" | "finished";

export type Countdown = {
    remainingMs: number;
    status: CountdownStatus;
    start: () => void;
    pause: () => void;
    reset: () => void;
    snapshot: CountdownSnapshot;
};

// What a countdown needs to be saved (localStorage) and resumed later, e.g. after the app was killed.
export type CountdownSnapshot =
    | { status: "idle" }
    | { status: "running"; endsAt: number }
    | { status: "paused"; remainingMs: number }
    | { status: "finished" };

// How often a running countdown recomputes the remaining time.
export const COUNTDOWN_TICK_MS = 250;

export function useCountdown(durationMs: number, saved?: CountdownSnapshot): Countdown {
    function initializeCountdown(): { status: CountdownStatus; remainingMs: number; endsAt: number } {
        switch (saved?.status) {
            case "running": {
                const remainingMs = Math.max(0, saved.endsAt - Date.now());
                return { status: remainingMs === 0 ? "finished" : "running", remainingMs, endsAt: saved.endsAt };
            }
            case "paused":
                return { status: "paused", remainingMs: saved.remainingMs, endsAt: 0 };
            case "finished":
                return { status: "finished", remainingMs: 0, endsAt: 0 };
            default:
                return { status: "idle", remainingMs: durationMs, endsAt: 0 };
        }
    }

    const [initial] = useState(initializeCountdown);

    const [status, setStatus] = useState<CountdownStatus>(initial.status);
    const [remainingMs, setRemainingMs] = useState(initial.remainingMs);
    const [endsAt, setEndsAt] = useState(initial.endsAt);

    function start() {
        if (status === "idle" || status === "paused") {
            setEndsAt(Date.now() + remainingMs);
            setStatus("running");
        }
    }

    function pause() {
        if (status === "running") {
            setRemainingMs(Math.max(0, endsAt - Date.now()));
            setStatus("paused");
        }
    }

    function reset() {
        setRemainingMs(durationMs);
        setStatus("idle");
    }

    useEffect(() => {
        if (status !== "running") return;

        const intervalId = setInterval(() => {
            const currentRemainingMs = Math.max(0, endsAt - Date.now());
            setRemainingMs(currentRemainingMs);
            if (currentRemainingMs <= 0) {
                setStatus("finished");
            }
        }, COUNTDOWN_TICK_MS);

        return () => clearInterval(intervalId);
    }, [status, endsAt]);

    function createSnapshot() {
        switch (status) {
            case "idle":
                return { status };
            case "running":
                return { status, endsAt };
            case "paused":
                return { status, remainingMs };
            case "finished":
                return { status };
        }
    }

    const snapshot: CountdownSnapshot = createSnapshot();

    return {
        remainingMs,
        status,
        start,
        pause,
        reset,
        snapshot,
    };
}
