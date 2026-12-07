// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CookStepText } from "@/components/recipes/cook-step-text";
import { stepTimerSource } from "@/components/recipes/step-time-button";
import { TimersProvider } from "@/components/timers/timers-provider";
import { stubAudioContext } from "@/lib/timers/fake-audio-context";
import { readStoredTimers, type Timer, writeStoredTimers } from "@/lib/timers/timer-storage";

const recipe = { id: 1, name: "Palačinky" };
const stepId = 11;

function renderStepText(
    text: string,
    {
        factor = 1,
        stepNumber = 1,
        shouldIgnoreTap,
    }: { factor?: number; stepNumber?: number; shouldIgnoreTap?: () => boolean } = {},
) {
    render(
        <TimersProvider>
            <CookStepText
                text={text}
                factor={factor}
                stepId={stepId}
                stepNumber={stepNumber}
                recipe={recipe}
                shouldIgnoreTap={shouldIgnoreTap}
            />
        </TimersProvider>,
    );
}

beforeEach(() => {
    stubAudioContext();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
});

describe("CookStepText", () => {
    it("shows a time as a button and starts its timer on tap", async () => {
        renderStepText("Duš 15 min.", { stepNumber: 3 });

        await userEvent.click(screen.getByRole("button", { name: "Spustit časovač 15 min" }));

        await waitFor(() => expect(readStoredTimers(localStorage)).toHaveLength(1));
        expect(readStoredTimers(localStorage)[0]).toMatchObject({
            durationMs: 900_000,
            label: "Krok 3 · 15 min",
            source: stepTimerSource(stepId, 900_000),
        });
    });

    it("ignores a tap while the step is being dragged", async () => {
        let dragging = true;
        renderStepText("Duš 15 min.", { shouldIgnoreTap: () => dragging });
        const button = screen.getByRole("button", { name: "Spustit časovač 15 min" });

        await userEvent.click(button);
        expect(readStoredTimers(localStorage)).toHaveLength(0);

        dragging = false;
        await userEvent.click(button);
        await waitFor(() => expect(readStoredTimers(localStorage)).toHaveLength(1));
    });

    it("starts the shorter time of a range", async () => {
        renderStepText("Vař 10–12 min");

        await userEvent.click(screen.getByRole("button", { name: "Spustit časovač 10 min" }));

        await waitFor(() => expect(readStoredTimers(localStorage)).toHaveLength(1));
        expect(readStoredTimers(localStorage)[0]).toMatchObject({ durationMs: 600_000, label: "Krok 1 · 10 min" });
    });

    it("does not start a second timer while the first runs", async () => {
        const user = userEvent.setup();
        renderStepText("Duš 15 min.");

        await user.click(screen.getByRole("button", { name: "Spustit časovač 15 min" }));
        const runningButton = await screen.findByRole("button", { name: "Časovač 15 min běží" });
        await user.click(runningButton);

        expect(runningButton.getAttribute("aria-disabled")).toBe("true");
        expect(readStoredTimers(localStorage)).toHaveLength(1);
    });

    it("lets the same time start again after its timer finished", async () => {
        const finishedTimer: Timer = {
            id: 1,
            label: "Krok 1 · 15 min",
            durationMs: 900_000,
            recipe,
            source: stepTimerSource(stepId, 900_000),
            snapshot: { status: "finished" },
        };
        writeStoredTimers(localStorage, [finishedTimer]);
        renderStepText("Duš 15 min.");

        await userEvent.click(screen.getByRole("button", { name: "Spustit časovač 15 min" }));

        await waitFor(() => expect(readStoredTimers(localStorage)).toHaveLength(2));
    });

    it("scales amounts and leaves times inside scalable braces alone", () => {
        renderStepText("Přidej {200 g} mouky a vař {10 min}.", { factor: 2 });

        expect(screen.getByText("400 g")).toBeTruthy();
        expect(screen.getByText("20 min")).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });
});
