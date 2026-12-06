// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { TimersProvider } from "@/components/timers/timers-provider";
import { areNotificationsEnabled } from "@/lib/push/push-client";
import { BELL_PARTIALS, CHIME_NOTES_HZ, RING_START_TIMES_S, unlockAlarmChime } from "@/lib/timers/alarm-chime";
import { stubAudioContext } from "@/lib/timers/fake-audio-context";
import { type Timer, TIMERS_STORAGE_KEY } from "@/lib/timers/timer-storage";

vi.mock("@/hooks/use-timer-push-sync", () => ({ useTimerPushSync: vi.fn() }));
vi.mock("@/lib/push/push-client", () => ({
    areNotificationsEnabled: vi.fn(),
    closeTimerNotification: vi.fn(),
    healPushSubscription: vi.fn(),
    registerServiceWorker: vi.fn(() => Promise.resolve(null)),
}));

const OSCILLATORS_PER_CHIME = RING_START_TIMES_S.length * CHIME_NOTES_HZ.length * BELL_PARTIALS.length;
let audioContexts: ReturnType<typeof stubAudioContext>;

const finishedTimer: Timer = {
    id: 1,
    label: "5 min",
    durationMs: 300_000,
    recipe: { id: 1, name: "Palačinky" },
    snapshot: { status: "finished" },
};

beforeEach(() => {
    audioContexts = stubAudioContext();
    localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify({ version: 1, timers: [finishedTimer] }));
    unlockAlarmChime();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
});

function chimesPlayed() {
    return audioContexts[0].oscillators.length / OSCILLATORS_PER_CHIME;
}

describe("TimersProvider alarm", () => {
    it("rings the chime when notifications are off", () => {
        vi.mocked(areNotificationsEnabled).mockReturnValue(false);

        render(<TimersProvider pushPublicKey="key">{null}</TimersProvider>);

        expect(chimesPlayed()).toBe(1);
    });

    it("stays silent when notifications are on, because the notification announces the timer", () => {
        vi.mocked(areNotificationsEnabled).mockReturnValue(true);

        render(<TimersProvider pushPublicKey="key">{null}</TimersProvider>);

        expect(chimesPlayed()).toBe(0);
    });

    it("rings the chime when push is not configured on the server", () => {
        vi.mocked(areNotificationsEnabled).mockReturnValue(true);

        render(<TimersProvider>{null}</TimersProvider>);

        expect(chimesPlayed()).toBe(1);
    });
});
