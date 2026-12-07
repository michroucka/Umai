import { describe, expect, it } from "vitest";
import { holdStepSeconds, stepCustomSeconds } from "@/lib/timers/custom-duration";

describe("holdStepSeconds", () => {
    it.each([
        [0, 60],
        [3, 60],
        [4, 300],
        [9, 300],
        [10, 600],
        [50, 600],
    ])("repeat %i moves %i s", (repeatIndex, expected) => {
        expect(holdStepSeconds(repeatIndex)).toBe(expected);
    });
});

describe("stepCustomSeconds", () => {
    it.each([
        [390, 1, 30, 420],
        [390, 1, 300, 600],
        [390, -1, 300, 300],
        [390, 1, 60, 420],
        [30, -1, 30, 30],
        [10_700, 1, 600, 10_800],
    ] as const)("%i s, direction %i, step %i -> %i", (current, direction, step, expected) => {
        expect(stepCustomSeconds(current, direction, step)).toBe(expected);
    });
});
