// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CookTimerButton, CookTimerList } from "@/components/recipes/cook-timers";
import { FIRST_REPEAT_DELAY_MS, REPEAT_INTERVAL_MS } from "@/hooks/use-hold-repeat";
import { TimersProvider } from "@/components/timers/timers-provider";
import { useCountdown, type Countdown, type CountdownSnapshot } from "@/hooks/use-countdown";
import { BELL_PARTIALS, CHIME_NOTES_HZ, RING_START_TIMES_S } from "@/lib/timers/alarm-chime";
import { stubAudioContext } from "@/lib/timers/fake-audio-context";

// The countdown logic is tested in hooks/use-countdown.test.ts; here only the UI on top of it.
vi.mock("@/hooks/use-countdown", () => ({ useCountdown: vi.fn() }));

const countdown = {
    start: vi.fn(),
    pause: vi.fn(),
    reset: vi.fn(),
};

type CountdownState = Pick<Countdown, "remainingMs" | "status">;

function snapshotOf({ status, remainingMs }: CountdownState, saved?: CountdownSnapshot): CountdownSnapshot {
    if (status === "running") return saved?.status === "running" ? saved : { status, endsAt: Date.now() + remainingMs };
    if (status === "paused") return { status, remainingMs };
    return { status };
}

function mockCountdown(state: CountdownState) {
    vi.mocked(useCountdown).mockImplementation((_, saved) => ({
        ...countdown,
        ...state,
        snapshot: snapshotOf(state, saved),
    }));
}

const recipe = { id: 1, name: "Palačinky" };

function renderCookTimers() {
    render(
        <TimersProvider>
            <CookTimerList recipeId={recipe.id} />
            <CookTimerButton recipe={recipe} />
        </TimersProvider>,
    );
}

const OSCILLATORS_PER_CHIME = RING_START_TIMES_S.length * CHIME_NOTES_HZ.length * BELL_PARTIALS.length;

let audioContexts: ReturnType<typeof stubAudioContext>;

beforeEach(() => {
    vi.clearAllMocks();
    audioContexts = stubAudioContext();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
});

function chimesPlayed() {
    return (audioContexts[0]?.oscillators.length ?? 0) / OSCILLATORS_PER_CHIME;
}

async function startTimer(name: string) {
    const user = userEvent.setup();
    renderCookTimers();
    await user.click(screen.getByRole("button", { name: "Časovač" }));
    await user.click(await screen.findByRole("button", { name }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    return user;
}

describe("Cook mode timers", () => {
    it("starts a countdown for the picked preset and shows the time left", async () => {
        mockCountdown({ remainingMs: 299_100, status: "running" });
        const pickedAt = Date.now();

        await startTimer("5 min");

        const [durationMs, saved] = vi.mocked(useCountdown).mock.lastCall!;
        expect(durationMs).toBe(300_000);
        expect(saved?.status).toBe("running");
        const endsAt = saved?.status === "running" ? saved.endsAt : 0;
        expect(endsAt).toBeGreaterThanOrEqual(pickedAt + 300_000);
        expect(endsAt).toBeLessThanOrEqual(Date.now() + 300_000);
        expect(screen.getByText("5:00")).toBeTruthy();
    });

    it("labels the 60 min preset like a stepper or step timer would", async () => {
        mockCountdown({ remainingMs: 3_600_000, status: "running" });

        await startTimer("60 min");

        expect(screen.getByRole("button", { name: /Zrušit časovač 1 h/ })).toBeTruthy();
    });

    it("starts a custom duration in half minutes", async () => {
        mockCountdown({ remainingMs: 330_000, status: "running" });
        const user = userEvent.setup();
        renderCookTimers();

        await user.click(screen.getByRole("button", { name: "Časovač" }));
        expect(await screen.findByText("5:00")).toBeTruthy();
        await user.click(screen.getByRole("button", { name: "Přidat čas" }));
        expect(screen.getByText("5:30")).toBeTruthy();
        await user.click(screen.getByRole("button", { name: "Spustit" }));

        expect(vi.mocked(useCountdown).mock.lastCall?.[0]).toBe(330_000);
        expect(screen.getByRole("button", { name: "Zrušit časovač 5 min 30 s" })).toBeTruthy();
    });

    it("disables the stepper at both ends of the range", async () => {
        const user = userEvent.setup();
        renderCookTimers();
        await user.click(screen.getByRole("button", { name: "Časovač" }));
        const remove = await screen.findByRole("button", { name: "Ubrat čas" });
        const add = screen.getByRole("button", { name: "Přidat čas" });

        for (let step = 0; step < 9; step++) fireEvent.click(remove);
        expect(screen.getByText("0:30")).toBeTruthy();
        expect(remove.hasAttribute("disabled")).toBe(true);

        for (let step = 0; step < 359; step++) fireEvent.click(add);
        expect(screen.getByText("3:00:00")).toBeTruthy();
        expect(add.hasAttribute("disabled")).toBe(true);
    });

    it("adds a time step when Enter is pressed on the button", async () => {
        const user = userEvent.setup();
        renderCookTimers();
        await user.click(screen.getByRole("button", { name: "Časovač" }));
        (await screen.findByRole("button", { name: "Přidat čas" })).focus();

        await user.keyboard("{Enter}");

        expect(screen.getByText("5:30")).toBeTruthy();
    });

    describe("holding the stepper", () => {
        async function openPickerWithFakeTimers() {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderCookTimers();
            await user.click(screen.getByRole("button", { name: "Časovač" }));
            return screen.findByRole("button", { name: "Přidat čas" });
        }

        beforeEach(() => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it("repeats after the first delay and speeds up to 5 minute steps", async () => {
            const add = await openPickerWithFakeTimers();

            fireEvent.pointerDown(add);
            act(() => vi.advanceTimersByTime(FIRST_REPEAT_DELAY_MS));
            expect(screen.getByText("6:00")).toBeTruthy();
            for (let repeat = 0; repeat < 3; repeat++) act(() => vi.advanceTimersByTime(REPEAT_INTERVAL_MS));
            expect(screen.getByText("9:00")).toBeTruthy();
            act(() => vi.advanceTimersByTime(REPEAT_INTERVAL_MS));
            expect(screen.getByText("10:00")).toBeTruthy();
            fireEvent.pointerUp(add);
        });

        it("does not add a tap step on release after a hold", async () => {
            const add = await openPickerWithFakeTimers();

            fireEvent.pointerDown(add);
            act(() => vi.advanceTimersByTime(FIRST_REPEAT_DELAY_MS));
            fireEvent.pointerUp(add);
            fireEvent.click(add);

            expect(screen.getByText("6:00")).toBeTruthy();
        });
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

        await user.click(screen.getByRole("button", { name: "Spustit časovač 1 min, zbývá 1:01" }));

        expect(countdown.start).toHaveBeenCalledOnce();
    });

    it("removes a timer", async () => {
        mockCountdown({ remainingMs: 61_000, status: "running" });
        const user = await startTimer("1 min");

        await user.click(screen.getByRole("button", { name: "Zrušit časovač 1 min" }));

        expect(screen.queryByText("1:01")).toBeNull();
    });

    it("unlocks the sound on the tap that starts a timer", async () => {
        mockCountdown({ remainingMs: 300_000, status: "running" });
        const user = userEvent.setup();
        renderCookTimers();

        await user.click(screen.getByRole("button", { name: "Časovač" }));
        expect(audioContexts).toHaveLength(0);
        await user.click(await screen.findByRole("button", { name: "5 min" }));

        expect(audioContexts).toHaveLength(1);
        expect(audioContexts[0].resume).toHaveBeenCalledOnce();
        expect(chimesPlayed()).toBe(0);
    });

    it("rings the chime and announces the finish, and the chip closes on tap", async () => {
        mockCountdown({ remainingMs: 0, status: "finished" });
        const user = await startTimer("3 min");

        expect(chimesPlayed()).toBe(1);
        expect(screen.getByText("Časovač 3 min doběhl")).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "Zavřít časovač 3 min" }));
        expect(screen.queryByText("Hotovo")).toBeNull();
        for (const oscillator of audioContexts[0].oscillators) expect(oscillator.stop).toHaveBeenCalledTimes(2);
    });

    it("stops the chime when the finished timer is cancelled", async () => {
        mockCountdown({ remainingMs: 0, status: "finished" });
        const user = await startTimer("3 min");

        await user.click(screen.getByRole("button", { name: "Zrušit časovač 3 min" }));

        for (const oscillator of audioContexts[0].oscillators) expect(oscillator.stop).toHaveBeenCalledTimes(2);
    });

    it("rings once per finished timer", async () => {
        mockCountdown({ remainingMs: 0, status: "finished" });
        const user = await startTimer("3 min");

        await user.click(screen.getByRole("button", { name: "Časovač" }));
        await user.click(await screen.findByRole("button", { name: "5 min" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        expect(screen.getAllByText("Hotovo")).toHaveLength(2);
        expect(chimesPlayed()).toBe(2);
    });

    it("does not ring while the timer runs", async () => {
        mockCountdown({ remainingMs: 120_000, status: "running" });

        await startTimer("3 min");

        expect(chimesPlayed()).toBe(0);
    });

    it("still finishes silently without Web Audio", async () => {
        vi.stubGlobal("AudioContext", undefined);
        mockCountdown({ remainingMs: 0, status: "finished" });

        await startTimer("3 min");

        expect(screen.getByText("Časovač 3 min doběhl")).toBeTruthy();
    });
});
