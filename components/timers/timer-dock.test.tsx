// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CookTimerButton, CookTimerList } from "@/components/recipes/cook-timers";
import { TimerDock } from "@/components/timers/timer-dock";
import { TimersProvider } from "@/components/timers/timers-provider";
import { useCountdown, type Countdown, type CountdownSnapshot } from "@/hooks/use-countdown";
import { BELL_PARTIALS, CHIME_NOTES_HZ, RING_START_TIMES_S, unlockAlarmChime } from "@/lib/timers/alarm-chime";
import { stubAudioContext } from "@/lib/timers/fake-audio-context";
import { readStoredTimers, type Timer, TIMERS_STORAGE_KEY } from "@/lib/timers/timer-storage";

// The countdown logic is tested in hooks/use-countdown.test.ts; here the mock resumes whatever snapshot it gets.
vi.mock("@/hooks/use-countdown", () => ({ useCountdown: vi.fn() }));
const route = vi.hoisted(() => ({ pathname: "/", search: "" }));
vi.mock("next/navigation", () => ({
    usePathname: () => route.pathname,
    useSearchParams: () => new URLSearchParams(route.search),
}));

const countdown = { start: vi.fn(), pause: vi.fn(), reset: vi.fn() };

function remainingOf(durationMs: number, snapshot: CountdownSnapshot) {
    if (snapshot.status === "running") return Math.max(0, snapshot.endsAt - Date.now());
    if (snapshot.status === "paused") return snapshot.remainingMs;
    return snapshot.status === "finished" ? 0 : durationMs;
}

function resumeSavedSnapshots() {
    vi.mocked(useCountdown).mockImplementation((durationMs, saved = { status: "idle" }): Countdown => ({
        ...countdown,
        status: saved.status === "running" && saved.endsAt <= Date.now() ? "finished" : saved.status,
        remainingMs: remainingOf(durationMs, saved),
        snapshot: saved.status === "running" && saved.endsAt <= Date.now() ? { status: "finished" } : saved,
    }));
}

const OSCILLATORS_PER_CHIME = RING_START_TIMES_S.length * CHIME_NOTES_HZ.length * BELL_PARTIALS.length;
let audioContexts: ReturnType<typeof stubAudioContext>;

beforeEach(() => {
    vi.clearAllMocks();
    resumeSavedSnapshots();
    audioContexts = stubAudioContext();
});

afterEach(() => {
    cleanup();
    route.pathname = "/";
    route.search = "";
    vi.unstubAllGlobals();
    localStorage.clear();
});

function chimesPlayed() {
    return (audioContexts[0]?.oscillators.length ?? 0) / OSCILLATORS_PER_CHIME;
}

const pancakes = { id: 1, name: "Palačinky" };

function storeTimers(timers: Timer[]) {
    localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify({ version: 1, timers }));
}

function savedTimer(snapshot: CountdownSnapshot): Timer {
    return { id: 3, label: "5 min", durationMs: 300_000, recipe: pancakes, snapshot };
}

function App({ cooking }: { cooking: boolean }) {
    return (
        <TimersProvider>
            {cooking && (
                <>
                    <CookTimerList recipeId={pancakes.id} />
                    <CookTimerButton recipe={pancakes} />
                </>
            )}
            <TimerDock />
        </TimersProvider>
    );
}

function dock() {
    return screen.queryByRole("region", { name: "Časovače" });
}

describe("TimerDock", () => {
    it("restores a running timer from localStorage and resumes its countdown", () => {
        const snapshot: CountdownSnapshot = { status: "running", endsAt: Date.now() + 90_000 };
        storeTimers([savedTimer(snapshot)]);

        render(<App cooking={false} />);

        expect(useCountdown).toHaveBeenCalledWith(300_000, snapshot);
        expect(
            within(dock()!).getByRole("button", { name: "Pozastavit časovač 5 min · Palačinky, zbývá 1:30" }),
        ).toBeTruthy();
    });

    it("restores a paused timer as paused", () => {
        storeTimers([savedTimer({ status: "paused", remainingMs: 42_000 })]);

        render(<App cooking={false} />);

        expect(
            within(dock()!).getByRole("button", { name: "Spustit časovač 5 min · Palačinky, zbývá 0:42" }),
        ).toBeTruthy();
    });

    it("shows a timer that ended while the app was closed as finished, silently because no tap unlocked the sound yet", () => {
        storeTimers([savedTimer({ status: "running", endsAt: Date.now() - 60_000 })]);

        render(<App cooking={false} />);

        expect(within(dock()!).getByText("Hotovo")).toBeTruthy();
        expect(screen.getByText("Časovač 5 min · Palačinky doběhl")).toBeTruthy();
        expect(chimesPlayed()).toBe(0);
        expect(readStoredTimers(localStorage)[0].snapshot).toEqual({ status: "finished" });
    });

    it("shows the finished timer without Web Audio and does not throw", () => {
        vi.stubGlobal("AudioContext", undefined);
        storeTimers([savedTimer({ status: "finished" })]);

        render(<App cooking={false} />);

        expect(within(dock()!).getByText("Hotovo")).toBeTruthy();
    });

    it.each([
        ["broken JSON", "{not json"],
        ["another version", JSON.stringify({ version: 99, timers: [] })],
        ["a timer without a snapshot", JSON.stringify({ version: 1, timers: [{ id: 1, label: "5 min" }] })],
    ])("ignores %s in storage", (_, value) => {
        localStorage.setItem(TIMERS_STORAGE_KEY, value);

        render(<App cooking={false} />);

        expect(dock()).toBeNull();
        expect(useCountdown).not.toHaveBeenCalled();
    });

    it("saves a started timer, its pause and its removal", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<App cooking />);

        await user.click(screen.getByRole("button", { name: "Časovač" }));
        await user.click(await screen.findByRole("button", { name: "5 min" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        const [stored] = readStoredTimers(localStorage);
        expect(stored).toMatchObject({ label: "5 min", durationMs: 300_000, recipe: pancakes });
        expect(stored.snapshot.status).toBe("running");

        rerender(<App cooking={false} />);
        await user.click(within(dock()!).getByRole("button", { name: "Zrušit časovač 5 min · Palačinky" }));

        expect(localStorage.getItem(TIMERS_STORAGE_KEY)).toBeNull();
        expect(dock()).toBeNull();
    });

    it("hides while cook mode shows the timers, and keeps them when cook mode closes", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<App cooking />);

        await user.click(screen.getByRole("button", { name: "Časovač" }));
        await user.click(await screen.findByRole("button", { name: "5 min" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        expect(dock()).toBeNull();
        expect(screen.getAllByRole("button", { name: /^Pozastavit časovač 5 min/ })).toHaveLength(1);
        const [, startedSnapshot] = vi.mocked(useCountdown).mock.lastCall!;

        rerender(<App cooking={false} />);

        expect(within(dock()!).getByRole("button", { name: /^Pozastavit časovač 5 min · Palačinky/ })).toBeTruthy();
        expect(vi.mocked(useCountdown).mock.lastCall).toEqual([300_000, startedSnapshot]);
    });

    it("keeps ringing once when a finished timer moves from cook mode to the dock, and stops on dismiss", async () => {
        storeTimers([savedTimer({ status: "finished" })]);
        unlockAlarmChime();
        const user = userEvent.setup();
        const { rerender } = render(<App cooking />);

        expect(chimesPlayed()).toBe(1);

        rerender(<App cooking={false} />);
        expect(chimesPlayed()).toBe(1);
        for (const oscillator of audioContexts[0].oscillators) expect(oscillator.stop).toHaveBeenCalledOnce();

        await user.click(within(dock()!).getByRole("button", { name: "Zavřít časovač 5 min · Palačinky" }));

        for (const oscillator of audioContexts[0].oscillators) expect(oscillator.stop).toHaveBeenCalledTimes(2);
    });

    it("shows timers from other recipes with the recipe name in cook mode", () => {
        storeTimers([{ ...savedTimer({ status: "paused", remainingMs: 42_000 }), recipe: { id: 9, name: "Guláš" } }]);

        render(
            <TimersProvider>
                <CookTimerList recipeId={pancakes.id} />
                <CookTimerButton recipe={pancakes} />
            </TimersProvider>,
        );

        expect(screen.getByRole("button", { name: "Spustit časovač 5 min · Guláš, zbývá 0:42" })).toBeTruthy();
    });

    describe("position", () => {
        const aboveTabBar = "bottom-[calc(var(--tab-bar-clearance)+0.875rem)]";
        const aboveActionBar = "bottom-[calc(var(--action-bar-clearance)+0.875rem)]";

        it.each([
            ["the recipe list", "/", "", aboveTabBar],
            ["the import step of a new recipe", "/recipes/new", "", aboveTabBar],
            ["the recipe detail with its Vařit bar", "/recipes/7", "", aboveActionBar],
            ["the new recipe form with its save bar", "/recipes/new", "?form", aboveActionBar],
            ["the edit form with its save bar", "/recipes/7/edit", "", aboveActionBar],
        ])("docks on %s", (_, pathname, search, bottom) => {
            route.pathname = pathname;
            route.search = search;
            storeTimers([savedTimer({ status: "paused", remainingMs: 42_000 })]);

            render(<App cooking={false} />);

            expect(dock()!.className.split(" ")).toContain(bottom);
        });
    });
});
