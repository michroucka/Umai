// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
    readStoredTimers,
    sameSnapshot,
    type Timer,
    TIMERS_STORAGE_KEY,
    writeStoredTimers,
} from "@/lib/timers/timer-storage";

const runningTimer: Timer = {
    id: 1,
    label: "5 min",
    durationMs: 300_000,
    recipe: { id: 7, name: "Palačinky" },
    snapshot: { status: "running", endsAt: 1_800_000_000_000 },
};

afterEach(() => localStorage.clear());

function store(value: unknown) {
    localStorage.setItem(TIMERS_STORAGE_KEY, typeof value === "string" ? value : JSON.stringify(value));
}

describe("timer storage", () => {
    it("reads back what it wrote", () => {
        const pausedTimer: Timer = { ...runningTimer, id: 2, snapshot: { status: "paused", remainingMs: 42_000 } };

        writeStoredTimers(localStorage, [runningTimer, pausedTimer]);

        expect(readStoredTimers(localStorage)).toEqual([runningTimer, pausedTimer]);
    });

    it("loads timers saved without a source", () => {
        store({ version: 1, timers: [runningTimer] });

        expect(readStoredTimers(localStorage)[0].source).toBeUndefined();
    });

    it("keeps the source", () => {
        const stepTimer: Timer = { ...runningTimer, source: "step:4:900000" };

        writeStoredTimers(localStorage, [stepTimer]);

        expect(readStoredTimers(localStorage)).toEqual([stepTimer]);
    });

    it("gives an empty list when nothing is saved", () => {
        expect(readStoredTimers(localStorage)).toEqual([]);
    });

    it("removes the key when the last timer is gone", () => {
        writeStoredTimers(localStorage, [runningTimer]);
        writeStoredTimers(localStorage, []);

        expect(localStorage.getItem(TIMERS_STORAGE_KEY)).toBeNull();
    });

    it.each([
        ["broken JSON", "{not json"],
        ["another version", { version: 99, timers: [runningTimer] }],
        ["a list without the version", [runningTimer]],
        ["an unknown status", { version: 1, timers: [{ ...runningTimer, snapshot: { status: "ringing" } }] }],
        [
            "a running timer without its end",
            { version: 1, timers: [{ ...runningTimer, snapshot: { status: "running" } }] },
        ],
        ["a missing recipe", { version: 1, timers: [{ ...runningTimer, recipe: undefined }] }],
        ["a timer id of zero", { version: 1, timers: [{ ...runningTimer, id: 0 }] }],
        ["a duration of zero", { version: 1, timers: [{ ...runningTimer, durationMs: 0 }] }],
        [
            "a negative paused time",
            { version: 1, timers: [{ ...runningTimer, snapshot: { status: "paused", remainingMs: -1 } }] },
        ],
        ["a source that is not text", { version: 1, timers: [{ ...runningTimer, source: 42 }] }],
    ])("ignores %s", (_, value) => {
        store(value);

        expect(readStoredTimers(localStorage)).toEqual([]);
    });

    it("does not throw when the storage refuses access", () => {
        const refusingStorage = {
            getItem: () => {
                throw new Error("SecurityError");
            },
            setItem: () => {
                throw new Error("QuotaExceededError");
            },
        } as unknown as Storage;

        expect(readStoredTimers(refusingStorage)).toEqual([]);
        expect(() => writeStoredTimers(refusingStorage, [runningTimer])).not.toThrow();
    });
});

describe("sameSnapshot", () => {
    it("compares snapshots by value", () => {
        expect(sameSnapshot({ status: "running", endsAt: 5 }, { status: "running", endsAt: 5 })).toBe(true);
        expect(sameSnapshot({ status: "running", endsAt: 5 }, { status: "running", endsAt: 6 })).toBe(false);
        expect(sameSnapshot({ status: "paused", remainingMs: 5 }, { status: "paused", remainingMs: 5 })).toBe(true);
        expect(sameSnapshot({ status: "paused", remainingMs: 5 }, { status: "running", endsAt: 5 })).toBe(false);
        expect(sameSnapshot({ status: "finished" }, { status: "finished" })).toBe(true);
    });
});
