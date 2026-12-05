// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { COUNTDOWN_TICK_MS, type CountdownSnapshot, useCountdown } from "@/hooks/use-countdown";

const ONE_MINUTE = 60_000;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

function renderCountdown(durationMs = ONE_MINUTE) {
    return renderHook(() => useCountdown(durationMs));
}

function advance(ms: number) {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
}

describe("useCountdown", () => {
    it("starts idle with the full duration and runs no timer", () => {
        const { result } = renderCountdown();

        expect(result.current.status).toBe("idle");
        expect(result.current.remainingMs).toBe(ONE_MINUTE);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("counts down after start()", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(10_000);

        expect(result.current.status).toBe("running");
        expect(result.current.remainingMs).toBe(50_000);
    });

    it("updates the remaining time at least every tick", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(COUNTDOWN_TICK_MS);

        expect(result.current.remainingMs).toBe(ONE_MINUTE - COUNTDOWN_TICK_MS);
    });

    it("computes the remaining time from the clock, so a late tick does not make it drift", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        // The browser throttles intervals in background tabs: the clock moves on without any tick firing.
        act(() => {
            vi.setSystemTime(Date.now() + 20_000);
        });
        advance(COUNTDOWN_TICK_MS);

        expect(result.current.remainingMs).toBe(ONE_MINUTE - 20_000 - COUNTDOWN_TICK_MS);
    });

    it("ignores start() while already running, so a double call does not restart it", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(10_000);
        act(() => result.current.start());
        advance(1_000);

        expect(result.current.status).toBe("running");
        expect(result.current.remainingMs).toBe(49_000);
        expect(vi.getTimerCount()).toBe(1);
    });

    it("keeps the remaining time while paused and continues from it", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(10_000);
        act(() => result.current.pause());
        advance(30_000);

        expect(result.current.status).toBe("paused");
        expect(result.current.remainingMs).toBe(50_000);

        act(() => result.current.start());
        advance(5_000);

        expect(result.current.status).toBe("running");
        expect(result.current.remainingMs).toBe(45_000);
    });

    it("stops the interval while paused", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        act(() => result.current.pause());

        expect(vi.getTimerCount()).toBe(0);
    });

    it("finishes at zero, never goes negative and stops ticking", () => {
        const { result } = renderCountdown(3_000);

        act(() => result.current.start());
        advance(10_000);

        expect(result.current.status).toBe("finished");
        expect(result.current.remainingMs).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("goes back to idle with the full duration on reset()", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(10_000);
        act(() => result.current.reset());

        expect(result.current.status).toBe("idle");
        expect(result.current.remainingMs).toBe(ONE_MINUTE);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("can start again after finishing and reset()", () => {
        const { result } = renderCountdown(3_000);

        act(() => result.current.start());
        advance(3_000);
        act(() => result.current.reset());
        act(() => result.current.start());
        advance(1_000);

        expect(result.current.status).toBe("running");
        expect(result.current.remainingMs).toBe(2_000);
    });

    it("clears the interval on unmount", () => {
        const { result, unmount } = renderCountdown();

        act(() => result.current.start());
        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});

describe("useCountdown snapshot", () => {
    it("is idle before start()", () => {
        const { result } = renderCountdown();

        expect(result.current.snapshot).toEqual({ status: "idle" });
    });

    it("holds the end time while running", () => {
        const { result } = renderCountdown();
        const startedAt = Date.now();

        act(() => result.current.start());
        advance(10_000);

        expect(result.current.snapshot).toEqual({ status: "running", endsAt: startedAt + ONE_MINUTE });
    });

    it("holds the remaining time while paused", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(10_000);
        act(() => result.current.pause());

        expect(result.current.snapshot).toEqual({ status: "paused", remainingMs: 50_000 });
    });

    it("moves the end time when a paused countdown continues", () => {
        const { result } = renderCountdown();

        act(() => result.current.start());
        advance(10_000);
        act(() => result.current.pause());
        advance(30_000);
        act(() => result.current.start());

        expect(result.current.snapshot).toEqual({ status: "running", endsAt: Date.now() + 50_000 });
    });

    it("is finished at zero", () => {
        const { result } = renderCountdown(3_000);

        act(() => result.current.start());
        advance(3_000);

        expect(result.current.snapshot).toEqual({ status: "finished" });
    });
});

describe("useCountdown resumed from a snapshot", () => {
    function resumeCountdown(saved: CountdownSnapshot, durationMs = ONE_MINUTE) {
        return renderHook(() => useCountdown(durationMs, saved));
    }

    it("keeps running towards a saved end time in the future", () => {
        const { result } = resumeCountdown({ status: "running", endsAt: Date.now() + 20_000 });

        expect(result.current.status).toBe("running");
        expect(result.current.remainingMs).toBe(20_000);

        advance(5_000);

        expect(result.current.remainingMs).toBe(15_000);
    });

    it("finishes at once when the saved end time has passed while the app was away", () => {
        const { result } = resumeCountdown({ status: "running", endsAt: Date.now() - 5_000 });

        expect(result.current.status).toBe("finished");
        expect(result.current.remainingMs).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("stays paused with the saved remaining time and continues from it", () => {
        const { result } = resumeCountdown({ status: "paused", remainingMs: 42_000 });

        expect(result.current.status).toBe("paused");
        expect(result.current.remainingMs).toBe(42_000);
        expect(vi.getTimerCount()).toBe(0);

        act(() => result.current.start());
        advance(2_000);

        expect(result.current.remainingMs).toBe(40_000);
    });

    it("stays finished", () => {
        const { result } = resumeCountdown({ status: "finished" });

        expect(result.current.status).toBe("finished");
        expect(result.current.remainingMs).toBe(0);
    });

    it("goes back to the full duration on reset()", () => {
        const { result } = resumeCountdown({ status: "paused", remainingMs: 42_000 });

        act(() => result.current.reset());

        expect(result.current.status).toBe("idle");
        expect(result.current.remainingMs).toBe(ONE_MINUTE);
    });

    it("reads the snapshot only on mount, so a new one passed later is ignored", () => {
        const { result, rerender } = renderHook(({ saved }) => useCountdown(ONE_MINUTE, saved), {
            initialProps: { saved: { status: "paused", remainingMs: 42_000 } as CountdownSnapshot },
        });

        rerender({ saved: { status: "paused", remainingMs: 1_000 } });

        expect(result.current.remainingMs).toBe(42_000);
    });
});
