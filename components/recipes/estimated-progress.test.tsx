// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { EstimatedProgress, estimatedProgress } from "@/components/recipes/estimated-progress";

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("estimatedProgress", () => {
    it("starts at zero and grows over time", () => {
        expect(estimatedProgress(0)).toBe(0);
        expect(estimatedProgress(5_000)).toBeGreaterThan(estimatedProgress(1_000));
    });

    it("never reaches the end before the answer arrives", () => {
        expect(estimatedProgress(120_000)).toBeLessThan(0.96);
    });
});

describe("EstimatedProgress", () => {
    it("shows the label and moves the bar while waiting", () => {
        vi.useFakeTimers();
        render(<EstimatedProgress label="AI upravuje recept…" />);
        const bar = screen.getByRole("progressbar", { name: "AI upravuje recept…" });
        expect(bar.getAttribute("aria-valuenow")).toBe("0");

        act(() => vi.advanceTimersByTime(10_000));

        expect(Number(bar.getAttribute("aria-valuenow"))).toBeGreaterThan(50);
    });
});
