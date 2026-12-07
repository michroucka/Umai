import { describe, expect, it } from "vitest";
import { formatClock, formatDurationLabel } from "./durations";

describe("formatClock", () => {
    it("formats minutes and seconds", () => {
        expect(formatClock(300_000)).toBe("5:00");
    });

    it("adds hours when there is at least one", () => {
        expect(formatClock(3_900_000)).toBe("1:05:00");
    });

    it("rounds a partial second up", () => {
        expect(formatClock(1)).toBe("0:01");
    });
});

describe("formatDurationLabel", () => {
    it.each([
        [900_000, "15 min"],
        [390_000, "6 min 30 s"],
        [30_000, "30 s"],
        [7_200_000, "2 h"],
        [5_400_000, "1 h 30 min"],
        [3_930_000, "1 h 5 min 30 s"],
    ])("labels %i ms as %s", (ms, label) => {
        expect(formatDurationLabel(ms)).toBe(label);
    });
});
