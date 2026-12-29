// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "motion/react";
import { WhatToCook } from "@/components/recipes/what-to-cook";
import type { RecipeWithTags } from "@/lib/types";

beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true;
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

function preferReducedMotion(reduce: boolean) {
    vi.stubGlobal(
        "matchMedia",
        (query: string) =>
            ({
                matches: reduce && query === "(prefers-reduced-motion: reduce)",
                media: query,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList,
    );
}

function recipe(id: number, name: string): RecipeWithTags {
    return { id, name, tags: ["Česká"], favorite: false, image: null, prepTime: 30, portions: 2 } as RecipeWithTags;
}

const soup = recipe(1, "Gulášová polévka");
const svickova = recipe(2, "Svíčková");
const pancakes = recipe(3, "Palačinky");

// Radix and Motion schedule short timeouts of their own; the slot ticks are the ones of 70 ms and more.
function spyOnSlotTimeouts() {
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
    return {
        pending() {
            const cleared = new Set(clearTimeoutSpy.mock.calls.map(([id]) => id));
            const slotIds = setTimeoutSpy.mock.calls.flatMap(([, delayMs], call) =>
                (delayMs ?? 0) >= 70 ? [setTimeoutSpy.mock.results[call].value] : [],
            );
            return slotIds.filter((id) => !cleared.has(id));
        },
    };
}

function shownRecipeName() {
    return document.querySelector("[aria-live='polite']")?.textContent;
}

describe("WhatToCook", () => {
    it("shows the title and the subtitle for the whole list or the results", () => {
        const { rerender } = render(<WhatToCook recipes={[soup]} recentlyCookedIds={[]} isFiltering={false} />);
        const button = screen.getByRole("button", { name: /Náhodný recept/ });
        expect(within(button).getByText("Vylosovat ze seznamu")).toBeTruthy();

        rerender(<WhatToCook recipes={[soup]} recentlyCookedIds={[]} isFiltering />);
        expect(within(button).getByText("Vylosovat z výsledků")).toBeTruthy();
    });

    it("renders nothing when no recipe is visible", () => {
        const { container } = render(<WhatToCook recipes={[]} recentlyCookedIds={[]} isFiltering={false} />);
        expect(container.innerHTML).toBe("");
    });

    it("opens a dialog with the pool size and skips recipes cooked this week", async () => {
        preferReducedMotion(true);
        const user = userEvent.setup();
        render(<WhatToCook recipes={[soup, svickova, pancakes]} recentlyCookedIds={[3]} isFiltering={false} />);

        await user.click(screen.getByRole("button", { name: /Náhodný recept/ }));

        const dialog = await screen.findByRole("dialog", { name: "Náhodný recept" });
        expect(within(dialog).getByText("2 recepty ve hře")).toBeTruthy();
        expect(within(dialog).getByText("bez receptů z posledního týdne")).toBeTruthy();
        const openLink = within(dialog).getByRole("link", { name: "Otevřít" });
        expect(["/recipes/1", "/recipes/2"]).toContain(openLink.getAttribute("href"));
        expect(["Gulášová polévka", "Svíčková"]).toContain(shownRecipeName());
    });

    it("picks another recipe with Jiný", async () => {
        preferReducedMotion(true);
        const user = userEvent.setup();
        render(<WhatToCook recipes={[soup, svickova]} recentlyCookedIds={[]} isFiltering={false} />);
        await user.click(screen.getByRole("button", { name: /Náhodný recept/ }));
        const dialog = await screen.findByRole("dialog", { name: "Náhodný recept" });
        const firstPick = shownRecipeName();

        await user.click(within(dialog).getByRole("button", { name: "Jiný" }));

        expect(shownRecipeName()).not.toBe(firstPick);
        expect(within(dialog).getByRole("link", { name: "Otevřít" }).getAttribute("href")).not.toBe(
            `/recipes/${firstPick === soup.name ? soup.id : svickova.id}`,
        );
    });

    it("shows the same recipe again with Jiný when it is the only one", async () => {
        preferReducedMotion(true);
        const user = userEvent.setup();
        render(<WhatToCook recipes={[soup]} recentlyCookedIds={[]} isFiltering={false} />);
        await user.click(screen.getByRole("button", { name: /Náhodný recept/ }));
        const dialog = await screen.findByRole("dialog", { name: "Náhodný recept" });

        await user.click(within(dialog).getByRole("button", { name: "Jiný" }));

        expect(shownRecipeName()).toBe("Gulášová polévka");
        expect(within(dialog).getByRole("link", { name: "Otevřít" }).getAttribute("href")).toBe("/recipes/1");
    });

    it("picks from the whole list without the skipped note when every recipe was cooked this week", async () => {
        preferReducedMotion(true);
        const user = userEvent.setup();
        render(<WhatToCook recipes={[soup, svickova]} recentlyCookedIds={[1, 2]} isFiltering={false} />);

        await user.click(screen.getByRole("button", { name: /Náhodný recept/ }));

        const dialog = await screen.findByRole("dialog", { name: "Náhodný recept" });
        expect(within(dialog).getByText("2 recepty ve hře")).toBeTruthy();
        expect(within(dialog).queryByText("bez receptů z posledního týdne")).toBeNull();
    });

    it("shows the meta line only when the recipe has a time or tags", async () => {
        preferReducedMotion(true);
        const user = userEvent.setup();
        const plain = { ...soup, prepTime: null, tags: [] };
        render(<WhatToCook recipes={[plain]} recentlyCookedIds={[]} isFiltering={false} />);

        await user.click(screen.getByRole("button", { name: /Náhodný recept/ }));

        const dialog = await screen.findByRole("dialog", { name: "Náhodný recept" });
        expect(within(dialog).queryByTestId("picked-meta")).toBeNull();
    });

    it("keeps the previous pick dimmed and inert while Jiný rolls, then refocuses Jiný", () => {
        preferReducedMotion(false);
        vi.useFakeTimers();
        render(<WhatToCook recipes={[soup, svickova, pancakes]} recentlyCookedIds={[]} isFiltering={false} />);
        fireEvent.click(screen.getByRole("button", { name: /Náhodný recept/ }));
        act(() => vi.runAllTimers());
        const firstHref = screen.getByRole("link", { name: "Otevřít" }).getAttribute("href");
        const reroll = screen.getByRole("button", { name: "Jiný" });
        reroll.focus();

        fireEvent.click(reroll);
        // A browser blurs the focused button when its container turns inert; jsdom does not.
        reroll.blur();

        const result = screen.getByRole("link", { name: "Otevřít" }).closest("[inert]");
        expect(result?.className).toContain("opacity-50");
        expect(screen.getByRole("link", { name: "Otevřít" }).getAttribute("href")).toBe(firstHref);
        expect(shownRecipeName()).toBe("");

        act(() => vi.runAllTimers());

        expect(screen.getByRole("link", { name: "Otevřít" }).closest("[inert]")).toBeNull();
        expect(document.activeElement).toBe(screen.getByRole("button", { name: "Jiný" }));
        expect(screen.getByRole("link", { name: "Otevřít" }).getAttribute("href")).not.toBe(firstHref);
    });

    it("builds the pool when the dialog opens, so a filter change while closed counts", async () => {
        preferReducedMotion(true);
        const user = userEvent.setup();
        const { rerender } = render(<WhatToCook recipes={[soup]} recentlyCookedIds={[]} isFiltering={false} />);
        rerender(<WhatToCook recipes={[svickova]} recentlyCookedIds={[]} isFiltering />);

        await user.click(screen.getByRole("button", { name: /Náhodný recept/ }));

        const dialog = await screen.findByRole("dialog", { name: "Náhodný recept" });
        expect(within(dialog).getByText("1 recept ve hře")).toBeTruthy();
        expect(within(dialog).queryByText("bez receptů z posledního týdne")).toBeNull();
        expect(shownRecipeName()).toBe("Svíčková");
    });

    it("rolls through names and then announces the pick", () => {
        preferReducedMotion(false);
        vi.useFakeTimers();
        render(<WhatToCook recipes={[soup, svickova, pancakes]} recentlyCookedIds={[]} isFiltering={false} />);

        fireEvent.click(screen.getByRole("button", { name: /Náhodný recept/ }));
        expect(shownRecipeName()).toBe("");

        act(() => vi.runAllTimers());

        expect(["Gulášová polévka", "Svíčková", "Palačinky"]).toContain(shownRecipeName());
        expect(screen.getByRole("link", { name: "Otevřít" })).toBeTruthy();
    });

    it("clears pending slot timeouts when the dialog closes mid-roll", () => {
        preferReducedMotion(false);
        vi.useFakeTimers();
        const slotTimeouts = spyOnSlotTimeouts();
        render(<WhatToCook recipes={[soup, svickova, pancakes]} recentlyCookedIds={[]} isFiltering={false} />);
        fireEvent.click(screen.getByRole("button", { name: /Náhodný recept/ }));
        act(() => vi.advanceTimersByTime(100));
        expect(slotTimeouts.pending()).not.toHaveLength(0);

        fireEvent.click(screen.getByRole("button", { name: "Zavřít" }));

        expect(slotTimeouts.pending()).toHaveLength(0);
    });

    it("clears pending slot timeouts on unmount", () => {
        preferReducedMotion(false);
        vi.useFakeTimers();
        const slotTimeouts = spyOnSlotTimeouts();
        const { unmount } = render(
            <WhatToCook recipes={[soup, svickova, pancakes]} recentlyCookedIds={[]} isFiltering={false} />,
        );
        fireEvent.click(screen.getByRole("button", { name: /Náhodný recept/ }));
        expect(slotTimeouts.pending()).not.toHaveLength(0);

        unmount();

        expect(slotTimeouts.pending()).toHaveLength(0);
    });
});
