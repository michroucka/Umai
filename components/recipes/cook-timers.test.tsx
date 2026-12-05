// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CookTimers } from "@/components/recipes/cook-timers";
import { useCountdown, type Countdown } from "@/hooks/use-countdown";

// The countdown logic is tested in hooks/use-countdown.test.ts; here only the UI on top of it.
vi.mock("@/hooks/use-countdown", () => ({ useCountdown: vi.fn() }));

const countdown = {
    start: vi.fn(),
    pause: vi.fn(),
    reset: vi.fn(),
};

function mockCountdown(state: Pick<Countdown, "remainingMs" | "status">) {
    vi.mocked(useCountdown).mockReturnValue({ ...countdown, ...state });
}

let playAlarm: ReturnType<typeof vi.spyOn>;
let pauseAlarm: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    vi.clearAllMocks();
    // jsdom has no media playback.
    playAlarm = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    pauseAlarm = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

async function startTimer(name: string) {
    const user = userEvent.setup();
    render(<CookTimers />);
    await user.click(screen.getByRole("button", { name: "Časovač" }));
    await user.click(await screen.findByRole("button", { name }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    return user;
}

describe("CookTimers", () => {
    it("starts a countdown for the picked preset and shows the time left", async () => {
        mockCountdown({ remainingMs: 299_100, status: "running" });

        await startTimer("5 min");

        expect(useCountdown).toHaveBeenCalledWith(300_000);
        expect(countdown.start).toHaveBeenCalled();
        expect(screen.getByText("5:00")).toBeTruthy();
    });

    it("starts a custom number of minutes", async () => {
        mockCountdown({ remainingMs: 360_000, status: "running" });
        const user = userEvent.setup();
        render(<CookTimers />);

        await user.click(screen.getByRole("button", { name: "Časovač" }));
        await user.click(await screen.findByRole("button", { name: "Přidat minutu" }));
        await user.click(screen.getByRole("button", { name: "Spustit" }));

        expect(useCountdown).toHaveBeenCalledWith(360_000);
        expect(screen.getByText("6:00")).toBeTruthy();
    });

    it("pauses a running timer", async () => {
        mockCountdown({ remainingMs: 61_000, status: "running" });
        const user = await startTimer("1 min");

        await user.click(screen.getByRole("button", { name: "Pozastavit časovač 1 min, zbývá 1:01" }));

        expect(countdown.pause).toHaveBeenCalledOnce();
    });

    it("continues a paused timer", async () => {
        mockCountdown({ remainingMs: 61_000, status: "paused" });
        const user = await startTimer("1 min");
        countdown.start.mockClear();

        await user.click(screen.getByRole("button", { name: "Spustit časovač 1 min, zbývá 1:01" }));

        expect(countdown.start).toHaveBeenCalledOnce();
    });

    it("removes a timer", async () => {
        mockCountdown({ remainingMs: 61_000, status: "running" });
        const user = await startTimer("1 min");

        await user.click(screen.getByRole("button", { name: "Zrušit časovač 1 min" }));

        expect(screen.queryByText("1:01")).toBeNull();
    });

    it("plays the alarm and announces the finish, and the chip closes on tap", async () => {
        mockCountdown({ remainingMs: 0, status: "finished" });
        const user = await startTimer("3 min");

        expect(playAlarm).toHaveBeenCalledOnce();
        expect(screen.getByText("Časovač 3 min doběhl")).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "Zavřít časovač 3 min" }));
        expect(screen.queryByText("Hotovo")).toBeNull();
        expect(pauseAlarm).toHaveBeenCalled();
    });

    it("does not play the alarm while the timer runs", async () => {
        mockCountdown({ remainingMs: 120_000, status: "running" });

        await startTimer("3 min");

        expect(playAlarm).not.toHaveBeenCalled();
    });
});
