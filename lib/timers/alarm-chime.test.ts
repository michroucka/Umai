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

    it("does nothing and does not throw without Web Audio", () => {
        vi.stubGlobal("AudioContext", undefined);

        expect(() => unlockAlarmChime()).not.toThrow();
        const stop = playAlarmChime();
        expect(() => stop()).not.toThrow();
    });
});
