// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useHoldRepeat } from "@/hooks/use-hold-repeat";

const primaryButton = { button: 0 };

function setup(disabled = false) {
    const onRepeat = vi.fn();
    const onTap = vi.fn();
    const hook = renderHook(({ disabled }) => useHoldRepeat(onRepeat, onTap, disabled), {
        initialProps: { disabled },
    });
    return { onRepeat, onTap, ...hook };
}

function advance(ms: number) {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("useHoldRepeat", () => {
    it("repeats with growing index after 400 ms, then every 150 ms", () => {
        const { result, onRepeat } = setup();

        act(() => result.current.onPointerDown(primaryButton));
        advance(399);
        expect(onRepeat).not.toHaveBeenCalled();
        advance(1);
        expect(onRepeat).toHaveBeenLastCalledWith(0);
        advance(300);
        expect(onRepeat).toHaveBeenCalledTimes(3);
        expect(onRepeat).toHaveBeenLastCalledWith(2);
    });

    it("does not start for a non-primary button", () => {
        const { result, onRepeat } = setup();

        act(() => result.current.onPointerDown({ button: 2 }));
        advance(1000);

        expect(onRepeat).not.toHaveBeenCalled();
    });

    it.each(["onPointerUp", "onPointerLeave", "onPointerCancel"] as const)("%s stops the repeat", (stopper) => {
        const { result, onRepeat } = setup();
        act(() => result.current.onPointerDown(primaryButton));
        advance(550);
        const callsBeforeStop = onRepeat.mock.calls.length;

        act(() => result.current[stopper]());
        advance(1000);

        expect(onRepeat).toHaveBeenCalledTimes(callsBeforeStop);
    });

    it("stops repeating when disabled turns true", () => {
        const { result, rerender, onRepeat } = setup();
        act(() => result.current.onPointerDown(primaryButton));
        advance(550);
        const callsBeforeDisable = onRepeat.mock.calls.length;

        rerender({ disabled: true });
        advance(1000);

        expect(onRepeat).toHaveBeenCalledTimes(callsBeforeDisable);
    });

    it("stops repeating after unmount", () => {
        const { result, unmount, onRepeat } = setup();
        act(() => result.current.onPointerDown(primaryButton));
        advance(550);
        const callsBeforeUnmount = onRepeat.mock.calls.length;

        unmount();
        advance(1000);

        expect(onRepeat).toHaveBeenCalledTimes(callsBeforeUnmount);
    });

    it("swallows the click after a hold, then taps normally", () => {
        const { result, onTap } = setup();
        act(() => result.current.onPointerDown(primaryButton));
        advance(400);
        act(() => result.current.onPointerUp());

        act(() => result.current.onClick());
        expect(onTap).not.toHaveBeenCalled();
        act(() => result.current.onClick());
        expect(onTap).toHaveBeenCalledOnce();
    });

    it("keeps swallowing the click when touch fires pointerleave between pointerup and click", () => {
        const { result, onTap } = setup();
        act(() => result.current.onPointerDown(primaryButton));
        advance(400);
        act(() => result.current.onPointerUp());
        act(() => result.current.onPointerLeave());

        act(() => result.current.onClick());

        expect(onTap).not.toHaveBeenCalled();
    });

    it("does not swallow a later keyboard tap when a hold was cancelled", () => {
        const { result, onTap } = setup();
        act(() => result.current.onPointerDown(primaryButton));
        advance(400);
        act(() => result.current.onPointerCancel());

        act(() => result.current.onClick());

        expect(onTap).toHaveBeenCalledOnce();
    });

    it("prevents the long-press context menu", () => {
        const { result } = setup();
        const preventDefault = vi.fn();

        result.current.onContextMenu({ preventDefault });

        expect(preventDefault).toHaveBeenCalledOnce();
    });
});
