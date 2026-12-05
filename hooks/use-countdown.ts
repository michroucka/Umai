export type CountdownStatus = "idle" | "running" | "paused" | "finished";

export type Countdown = {
    remainingMs: number;
    status: CountdownStatus;
    start: () => void;
    pause: () => void;
    reset: () => void;
};

// How often a running countdown recomputes the remaining time.
export const COUNTDOWN_TICK_MS = 250;

export function useCountdown(durationMs: number): Countdown {
    throw new Error("Not implemented");
}
