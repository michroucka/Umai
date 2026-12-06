// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    BELL_PARTIALS,
    CHIME_NOTES_HZ,
    NOTE_SPACING_S,
    RING_START_TIMES_S,
    playAlarmChime,
    unlockAlarmChime,
} from "@/lib/timers/alarm-chime";
import { stubAudioContext } from "@/lib/timers/fake-audio-context";

const OSCILLATORS_PER_CHIME = RING_START_TIMES_S.length * CHIME_NOTES_HZ.length * BELL_PARTIALS.length;

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

function setVisibility(visibilityState: DocumentVisibilityState) {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibilityState });
    document.dispatchEvent(new Event("visibilitychange"));
}

function hidePageAndComeBack() {
    setVisibility("hidden");
    setVisibility("visible");
}

describe("unlockAlarmChime", () => {
    it("creates and resumes the audio context without making a sound", () => {
        const contexts = stubAudioContext();

        unlockAlarmChime();

        expect(contexts).toHaveLength(1);
        expect(contexts[0].resume).toHaveBeenCalledOnce();
        expect(contexts[0].oscillators).toHaveLength(0);
    });

    it("does not resume a context that already runs", () => {
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";

        unlockAlarmChime();

        expect(contexts).toHaveLength(1);
        expect(contexts[0].resume).toHaveBeenCalledOnce();
    });

    it("lets Safari play while the ringer switch is on silent", () => {
        stubAudioContext();
        const audioSession = { type: "auto" };
        vi.stubGlobal("navigator", { ...navigator, audioSession });

        unlockAlarmChime();

        expect(audioSession.type).toBe("playback");
    });

    it("replaces a context iOS left interrupted after the background", () => {
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "interrupted";

        unlockAlarmChime();
        playAlarmChime();

        expect(contexts).toHaveLength(2);
        expect(contexts[0].close).toHaveBeenCalledOnce();
        expect(contexts[1].resume).toHaveBeenCalled();
        expect(contexts[1].oscillators).toHaveLength(OSCILLATORS_PER_CHIME);
    });

    it("replaces a context that lived through the page being hidden, even if it claims to run", () => {
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";
        hidePageAndComeBack();

        unlockAlarmChime();

        expect(contexts).toHaveLength(2);
        expect(contexts[0].close).toHaveBeenCalledOnce();
    });

    it("unlocks a fresh context on the first tap after the page comes back", () => {
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";
        hidePageAndComeBack();

        document.body.click();
        document.body.click();

        expect(contexts).toHaveLength(2);
        expect(contexts[1].resume).toHaveBeenCalled();
    });

    it("keeps the context while the page stays visible", () => {
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";

        unlockAlarmChime();
        document.body.click();

        expect(contexts).toHaveLength(1);
        expect(contexts[0].close).not.toHaveBeenCalled();
    });
});

describe("playAlarmChime", () => {
    it("schedules three rings of the bell chord on the shared context", () => {
        const contexts = stubAudioContext();
        unlockAlarmChime();

        playAlarmChime();

        expect(contexts).toHaveLength(1);
        const oscillators = contexts[0].oscillators;
        expect(oscillators).toHaveLength(OSCILLATORS_PER_CHIME);
        const lastStart = Math.max(...oscillators.map((oscillator) => oscillator.start.mock.calls[0][0]));
        expect(lastStart).toBeCloseTo(RING_START_TIMES_S.at(-1)! + (CHIME_NOTES_HZ.length - 1) * NOTE_SPACING_S);
    });

    it("stops only its own oscillators", () => {
        vi.useFakeTimers();
        const contexts = stubAudioContext();
        unlockAlarmChime();
        const stopFirstChime = playAlarmChime();
        playAlarmChime();
        const [firstChime, secondChime] = [
            contexts[0].oscillators.slice(0, OSCILLATORS_PER_CHIME),
            contexts[0].oscillators.slice(OSCILLATORS_PER_CHIME),
        ];

        stopFirstChime();

        for (const oscillator of firstChime) expect(oscillator.stop).toHaveBeenCalledTimes(2);
        for (const oscillator of secondChime) expect(oscillator.stop).toHaveBeenCalledOnce();
    });

    it("suspends the context once the chime has rung out, so iOS stops showing it as playing", () => {
        vi.useFakeTimers();
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";
        playAlarmChime();

        vi.advanceTimersByTime(4000);
        expect(contexts[0].suspend).not.toHaveBeenCalled();
        vi.advanceTimersByTime(2000);
        expect(contexts[0].suspend).toHaveBeenCalledOnce();
    });

    it("suspends the context only after the last of several chimes is stopped", () => {
        vi.useFakeTimers();
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";
        const stopFirstChime = playAlarmChime();
        const stopSecondChime = playAlarmChime();

        stopFirstChime();
        vi.advanceTimersByTime(500);
        expect(contexts[0].suspend).not.toHaveBeenCalled();
        stopSecondChime();
        vi.advanceTimersByTime(500);
        expect(contexts[0].suspend).toHaveBeenCalledOnce();

        vi.advanceTimersByTime(10_000);
        expect(contexts[0].suspend).toHaveBeenCalledOnce();
    });

    it("resumes a context suspended after an earlier chime", () => {
        vi.useFakeTimers();
        const contexts = stubAudioContext();
        unlockAlarmChime();
        contexts[0].state = "running";
        playAlarmChime();
        vi.advanceTimersByTime(10_000);

        playAlarmChime();

        expect(contexts[0].resume).toHaveBeenCalledTimes(2);
    });

    it("does nothing and does not throw without Web Audio", () => {
        vi.stubGlobal("AudioContext", undefined);

        expect(() => unlockAlarmChime()).not.toThrow();
        const stop = playAlarmChime();
        expect(() => stop()).not.toThrow();
    });
});
