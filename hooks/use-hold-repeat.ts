import { useCallback, useEffect, useRef } from "react";

export const FIRST_REPEAT_DELAY_MS = 500;
export const REPEAT_INTERVAL_MS = 300;

export function useHoldRepeat(onRepeat: (repeatIndex: number) => void, onTap: () => void, disabled: boolean) {
    const onRepeatRef = useRef(onRepeat);
    const onTapRef = useRef(onTap);
    const delayTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
    const repeatInterval = useRef<ReturnType<typeof setInterval>>(undefined);
    const repeatedDuringHold = useRef(false);

    useEffect(() => {
        onRepeatRef.current = onRepeat;
        onTapRef.current = onTap;
    });

    const stop = useCallback(() => {
        clearTimeout(delayTimeout.current);
        clearInterval(repeatInterval.current);
    }, []);

    useEffect(() => {
        if (!disabled) return;
        stop();
        repeatedDuringHold.current = false;
    }, [disabled, stop]);

    useEffect(() => stop, [stop]);

    function cancelHold() {
        stop();
        repeatedDuringHold.current = false;
    }

    function start(event: { button: number }) {
        if (event.button !== 0) return;
        stop();
        repeatedDuringHold.current = false;
        delayTimeout.current = setTimeout(() => {
            let repeatIndex = 0;
            repeatedDuringHold.current = true;
            onRepeatRef.current(repeatIndex++);
            repeatInterval.current = setInterval(() => onRepeatRef.current(repeatIndex++), REPEAT_INTERVAL_MS);
        }, FIRST_REPEAT_DELAY_MS);
    }

    function handleClick() {
        // The click that follows the release of a hold must not add one more tap step.
        if (repeatedDuringHold.current) {
            repeatedDuringHold.current = false;
            return;
        }
        onTapRef.current();
    }

    return {
        onPointerDown: start,
        onPointerUp: stop,
        onPointerLeave: stop,
        onPointerCancel: cancelHold,
        onKeyDown: cancelHold,
        onClick: handleClick,
        onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    };
}
