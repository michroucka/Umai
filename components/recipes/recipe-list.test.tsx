// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeList } from "@/components/recipes/recipe-list";
import type { RecipeWithTags } from "@/lib/types";

// jsdom has no Next router: re-read window.location whenever history changes, as Next does for native replaceState.
vi.mock("next/navigation", async () => {
    const { useSyncExternalStore } = await import("react");
    const historyChanged = "test:historychange";
    const originalReplaceState = window.history.replaceState.bind(window.history);
    window.history.replaceState = (...args: Parameters<History["replaceState"]>) => {
        originalReplaceState(...args);
        window.dispatchEvent(new Event(historyChanged));
    };

    function subscribe(onChange: () => void) {
        window.addEventListener(historyChanged, onChange);
        return () => window.removeEventListener(historyChanged, onChange);
    }

    return {
        useSearchParams: () => {
            const search = useSyncExternalStore(subscribe, () => window.location.search);
            return new URLSearchParams(search);
        },
    };
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

beforeEach(() => {
    window.history.replaceState(null, "", "/");
});

function recipe(id: number, name: string, tags: string[]): RecipeWithTags {
    return { id, name, tags, image: null, prepTime: null, portions: 2 } as RecipeWithTags;
}

const recipes = [recipe(1, "Gulášová polévka", ["Polévka", "Česká"]), recipe(2, "Svíčková", ["Česká"])];
const tags = ["Česká", "Polévka"];

function chip(name: string) {
    return within(screen.getByRole("group", { name: "Filtr štítků" })).getByRole("button", { name });
}

describe("RecipeList tag filter", () => {
    it("ignores an unknown tag in the URL", () => {
        window.history.replaceState(null, "", "/?tag=Neexistuje");
        render(<RecipeList recipes={recipes} tags={tags} />);

        expect(screen.getByText("Gulášová polévka")).toBeTruthy();
        expect(screen.getByText("Svíčková")).toBeTruthy();
        expect(chip("Vše").getAttribute("aria-pressed")).toBe("true");
    });

    it("shows the filtered empty state without a create button", async () => {
        const user = userEvent.setup();
        render(<RecipeList recipes={recipes} tags={tags} />);

        await user.type(screen.getByRole("searchbox", { name: "Hledat" }), "svíčková");
        await user.click(chip("Polévka"));

        expect(screen.getByText("Nic takového")).toBeTruthy();
        expect(screen.getByText("Zkus jiný název nebo štítek.")).toBeTruthy();
        expect(screen.queryByText("Vytvořit recept")).toBeNull();
    });

    it("writes the selected tag to the URL", async () => {
        const user = userEvent.setup();
        const replaceState = vi.spyOn(window.history, "replaceState");
        render(<RecipeList recipes={recipes} tags={tags} />);

        await user.click(chip("Česká"));

        expect(replaceState).toHaveBeenLastCalledWith(null, "", "?tag=%C4%8Cesk%C3%A1");
        expect(chip("Česká").getAttribute("aria-pressed")).toBe("true");
        expect(chip("Vše").getAttribute("aria-pressed")).toBe("false");
    });

    it("hides the chip row when no tags exist", () => {
        render(<RecipeList recipes={recipes} tags={[]} />);
        expect(screen.queryByRole("group", { name: "Filtr štítků" })).toBeNull();
    });
});
