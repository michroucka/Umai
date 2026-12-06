// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useTimerPushSync } from "@/hooks/use-timer-push-sync";
import { syncTimerPushes } from "@/lib/actions/sync-timer-pushes";
import type { Timer } from "@/lib/timers/timer-storage";

vi.mock("@/lib/actions/sync-timer-pushes", () => ({ syncTimerPushes: vi.fn() }));

const recipe = { id: 1, name: "Guláš" };
const runningTimer: Timer = {
    id: 1,
    label: "10 min",
    durationMs: 600_000,
    recipe,
    snapshot: { status: "running", endsAt: Date.now() + 600_000 },
};

describe("useTimerPushSync", () => {
    beforeEach(() => {
        vi.mocked(syncTimerPushes).mockReset().mockResolvedValue(undefined);
    });

    it("syncs on mount", () => {
        renderHook(() => useTimerPushSync([runningTimer], true));

        expect(syncTimerPushes).toHaveBeenCalledOnce();
        expect(vi.mocked(syncTimerPushes).mock.calls[0][0]).toMatchObject([{ id: 1, label: "10 min", recipe }]);
    });

    it("does not send a timer that ended while the app was closed", () => {
        const endedWhileClosed: Timer = {
            ...runningTimer,
            snapshot: { status: "running", endsAt: Date.now() - 60_000 },
        };

        renderHook(() => useTimerPushSync([endedWhileClosed], true));

        expect(syncTimerPushes).toHaveBeenCalledWith([]);
    });

    it("does not sync again when nothing changed", () => {
        const { rerender } = renderHook(({ timers }) => useTimerPushSync(timers, true), {
            initialProps: { timers: [runningTimer] },
        });

        rerender({ timers: [{ ...runningTimer }] });

        expect(syncTimerPushes).toHaveBeenCalledOnce();
    });

    it("syncs again when a timer is paused", () => {
        const { rerender } = renderHook(({ timers }) => useTimerPushSync(timers, true), {
            initialProps: { timers: [runningTimer] },
        });

        rerender({ timers: [{ ...runningTimer, snapshot: { status: "paused", remainingMs: 1_000 } }] });

        expect(syncTimerPushes).toHaveBeenCalledTimes(2);
        expect(vi.mocked(syncTimerPushes).mock.calls[1][0]).toEqual([]);
    });

    it("does nothing when disabled", () => {
        renderHook(() => useTimerPushSync([runningTimer], false));

        expect(syncTimerPushes).not.toHaveBeenCalled();
    });
});
