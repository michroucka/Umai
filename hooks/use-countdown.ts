import { useEffect, useRef, useState } from "react";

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
    const [remainingMs, setRemainingMs] = useState(durationMs);
    const [status, setStatus] = useState<CountdownStatus>("idle");

    const countdownEnd = useRef<number>(0);

    function start() {
        if (status === "idle" || status === "paused") {
            countdownEnd.current = Date.now() + remainingMs;
            setStatus("running");
        }
    }

    function pause() {
        if (status === "running") {
            setRemainingMs(Math.max(0, countdownEnd.current - Date.now()));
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
            const currentRemainingMs = Math.max(0, countdownEnd.current - Date.now());
            setRemainingMs(currentRemainingMs);
            if (currentRemainingMs <= 0) {
                setStatus("finished");
            }
        }, COUNTDOWN_TICK_MS);

        return () => clearInterval(intervalId);
    }, [status]);

    return {
        remainingMs,
        status,
        start,
        pause,
        reset,
    };
}
