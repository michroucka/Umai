import { describe, expect, it } from "vitest";
import { stepExitX, STEP_SLIDE_PX } from "./step-slide";

describe("stepExitX", () => {
    it("moves a step a small distance out when there was no swipe", () => {
        expect(stepExitX(1, 0)).toBe(-STEP_SLIDE_PX);
        expect(stepExitX(-1, 0)).toBe(STEP_SLIDE_PX);
    });

    it("keeps moving in the swipe direction from where the finger let go", () => {
        expect(stepExitX(1, -150)).toBe(-150 - STEP_SLIDE_PX);
        expect(stepExitX(-1, 120)).toBe(120 + STEP_SLIDE_PX);
    });

    it("ignores a release on the other side of the start", () => {
        expect(stepExitX(1, 30)).toBe(-STEP_SLIDE_PX);
    });
});
