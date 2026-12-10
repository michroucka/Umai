// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeList } from "@/components/recipes/recipe-list";
import type { RecipeWithTags } from "@/lib/types";
import { saveHomeSort } from "@/lib/actions/save-home-sort";

vi.mock("@/lib/actions/save-home-sort", () => ({ saveHomeSort: vi.fn(() => Promise.resolve()) }));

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

function recipe(
    id: number,
    name: string,
    tags: string[],
    favorite = false,
    ingredientNames: string[] = [],
): RecipeWithTags {
    return {
        id,
        name,
        tags,
        ingredientNames,
        favorite,
        image: null,
        prepTime: null,
        portions: 2,
    } as RecipeWithTags;
}

const recipes = [recipe(1, "Gulášová polévka", ["Polévka", "Česká"]), recipe(2, "Svíčková", ["Česká"])];
const tags = ["Česká", "Polévka"];

function chip(name: string) {
    return within(screen.getByRole("group", { name: "Filtr štítků" })).getByRole("button", { name });
}

describe("RecipeList search", () => {
    it("writes the search text to the URL and removes it when cleared", async () => {
        const user = userEvent.setup();
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);
        const searchbox = screen.getByRole("searchbox", { name: "Hledat" });
        await user.type(searchbox, "svíč");
        expect(new URLSearchParams(window.location.search).get("q")).toBe("svíč");
        await user.clear(searchbox);
        expect(window.location.search).toBe("");
    });

    it("keeps the other filters in the URL while typing", async () => {
        const user = userEvent.setup();
        window.history.replaceState(null, "", "/?tag=%C4%8Cesk%C3%A1");
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);
        await user.type(screen.getByRole("searchbox", { name: "Hledat" }), "s");
        expect(new URLSearchParams(window.location.search).getAll("tag")).toEqual(["Česká"]);
    });

    it("restores the search text from the URL", () => {
        window.history.replaceState(null, "", "/?q=svíčková");
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);
        expect((screen.getByRole("searchbox", { name: "Hledat" }) as HTMLInputElement).value).toBe("svíčková");
        expect(screen.queryByText("Gulášová polévka")).toBeNull();
        expect(screen.getByText("Svíčková")).toBeTruthy();
    });

    it("finds a recipe by an ingredient", async () => {
        const user = userEvent.setup();
        const withIngredients = [
            recipe(1, "Gulášová polévka", [], false, ["Hovězí plec", "Brambory"]),
            recipe(2, "Svíčková", [], false, ["Hovězí svíčková", "Smetana"]),
        ];
        render(<RecipeList recipes={withIngredients} tags={[]} recentCookDays={[]} cookedThisWeekIds={[]} />);

        await user.type(screen.getByRole("searchbox", { name: "Hledat" }), "smetana");

        expect(screen.getByText("Svíčková")).toBeTruthy();
        expect(screen.queryByText("Gulášová polévka")).toBeNull();
    });
});

describe("RecipeList tag filter", () => {
    it("ignores an unknown tag in the URL", () => {
        window.history.replaceState(null, "", "/?tag=Neexistuje");
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        expect(screen.getByText("Gulášová polévka")).toBeTruthy();
        expect(screen.getByText("Svíčková")).toBeTruthy();
        expect(chip("Vše").getAttribute("aria-pressed")).toBe("true");
    });

    it("shows the filtered empty state without a create button", async () => {
        const user = userEvent.setup();
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        await user.type(screen.getByRole("searchbox", { name: "Hledat" }), "svíčková");
        await user.click(chip("Polévka"));

        expect(screen.getByText("Nic takového")).toBeTruthy();
        expect(screen.getByText("Zkus jiný název, surovinu nebo štítek.")).toBeTruthy();
        expect(screen.queryByText("Vytvořit recept")).toBeNull();
    });

    it("writes the selected tag to the URL", async () => {
        const user = userEvent.setup();
        const replaceState = vi.spyOn(window.history, "replaceState");
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        await user.click(chip("Česká"));

        expect(replaceState).toHaveBeenLastCalledWith(null, "", "?tag=%C4%8Cesk%C3%A1");
        expect(chip("Česká").getAttribute("aria-pressed")).toBe("true");
        expect(chip("Vše").getAttribute("aria-pressed")).toBe("false");
    });

    it("hides the chip row when no tags exist", () => {
        render(<RecipeList recipes={recipes} tags={[]} recentCookDays={[]} cookedThisWeekIds={[]} />);
        expect(screen.queryByRole("group", { name: "Filtr štítků" })).toBeNull();
    });
});

const favoriteRecipes = [
    recipe(1, "Miso polévka", ["Polévka", "Asie"]),
    recipe(2, "Svíčková", ["Česká"], true),
    recipe(3, "Pad thai", ["Asie"]),
];
const favoriteTags = ["Asie", "Česká", "Polévka"];

function favoriteChip() {
    return chip("Oblíbené");
}

describe("RecipeList favorites filter", () => {
    it("writes fav=1 and keeps an existing tag", async () => {
        const user = userEvent.setup();
        window.history.replaceState(null, "", "/?tag=Asie");
        const replaceState = vi.spyOn(window.history, "replaceState");
        render(<RecipeList recipes={favoriteRecipes} tags={favoriteTags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        await user.click(favoriteChip());

        expect(replaceState).toHaveBeenLastCalledWith(null, "", "?tag=Asie&fav=1");
        expect(favoriteChip().getAttribute("aria-pressed")).toBe("true");
    });

    it("shows the empty state when no recipe is a favorite", () => {
        window.history.replaceState(null, "", "/?fav=1");
        render(<RecipeList recipes={recipes} tags={tags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        expect(screen.getByText("Nic takového")).toBeTruthy();
        expect(screen.queryByText("Vytvořit recept")).toBeNull();
    });

    it("shows the empty state when no favorite has the tag", () => {
        window.history.replaceState(null, "", "/?fav=1&tag=Asie");
        render(<RecipeList recipes={favoriteRecipes} tags={favoriteTags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        expect(screen.getByText("Nic takového")).toBeTruthy();
    });

    it("clears tags and favorites with Vše", async () => {
        const user = userEvent.setup();
        window.history.replaceState(null, "", "/?fav=1&tag=%C4%8Cesk%C3%A1");
        const replaceState = vi.spyOn(window.history, "replaceState");
        render(<RecipeList recipes={favoriteRecipes} tags={favoriteTags} recentCookDays={[]} cookedThisWeekIds={[]} />);

        await user.click(chip("Vše"));

        expect(replaceState).toHaveBeenLastCalledWith(null, "", "/");
        expect(favoriteChip().getAttribute("aria-pressed")).toBe("false");
    });

    it("keeps the chip row with fav=1 when there are no tags and no favorites", async () => {
        const user = userEvent.setup();
        window.history.replaceState(null, "", "/?fav=1");
        const replaceState = vi.spyOn(window.history, "replaceState");
        render(<RecipeList recipes={recipes} tags={[]} recentCookDays={[]} cookedThisWeekIds={[]} />);

        await user.click(chip("Vše"));

        expect(replaceState).toHaveBeenLastCalledWith(null, "", "/");
    });

    it("shows the chip row for a favorite even without tags", () => {
        render(<RecipeList recipes={favoriteRecipes} tags={[]} recentCookDays={[]} cookedThisWeekIds={[]} />);
        expect(favoriteChip()).toBeTruthy();
    });
});

describe("RecipeList recently cooked strip", () => {
    function strip() {
        return screen.queryByRole("region", { name: "Naposledy vařené" });
    }

    it("lists recipes in the given order and skips unknown ids", () => {
        render(
            <RecipeList
                recipes={favoriteRecipes}
                tags={favoriteTags}
                recentCookDays={[
                    { recipeId: 3, day: "včera" },
                    { recipeId: 99, day: "dnes" },
                    { recipeId: 1, day: "12. 11." },
                ]}
                cookedThisWeekIds={[]}
            />,
        );

        const headings = within(strip()!).getAllByRole("heading", { level: 3 });
        expect(headings.map((heading) => heading.textContent)).toEqual(["Pad thai", "Miso polévka"]);
        const links = within(strip()!).getAllByRole("link");
        expect(links.map((link) => link.textContent)).toEqual([
            expect.stringContaining("Vařeno včera"),
            expect.stringContaining("Vařeno 12. 11."),
        ]);
    });

    it("is absent without cooked recipes", () => {
        render(<RecipeList recipes={favoriteRecipes} tags={favoriteTags} recentCookDays={[]} cookedThisWeekIds={[]} />);
        expect(strip()).toBeNull();
    });

    it("is absent while searching", async () => {
        const user = userEvent.setup();
        render(
            <RecipeList
                recipes={favoriteRecipes}
                tags={favoriteTags}
                recentCookDays={[{ recipeId: 1, day: "dnes" }]}
                cookedThisWeekIds={[]}
            />,
        );

        await user.type(screen.getByRole("searchbox", { name: "Hledat" }), "mi");

        expect(strip()).toBeNull();
    });

    it("is absent with the favorites filter", () => {
        window.history.replaceState(null, "", "/?fav=1");
        render(
            <RecipeList
                recipes={favoriteRecipes}
                tags={favoriteTags}
                recentCookDays={[{ recipeId: 2, day: "dnes" }]}
                cookedThisWeekIds={[]}
            />,
        );
        expect(strip()).toBeNull();
    });

    it("is absent with a tag filter", () => {
        window.history.replaceState(null, "", "/?tag=Asie");
        render(
            <RecipeList
                recipes={favoriteRecipes}
                tags={favoriteTags}
                recentCookDays={[{ recipeId: 1, day: "dnes" }]}
                cookedThisWeekIds={[]}
            />,
        );
        expect(strip()).toBeNull();
    });
});

describe("RecipeList sort", () => {
    const dated = [
        { ...recipe(1, "Avokádo", []), date: "2026-12-01T10:00:00.000Z" },
        { ...recipe(2, "Bramboračka", []), date: "2026-12-05T10:00:00.000Z" },
        { ...recipe(3, "Čočka", []), date: "2026-12-03T10:00:00.000Z" },
    ] as RecipeWithTags[];

    function cardOrder() {
        return screen
            .getAllByRole("link")
            .map((link) => link.getAttribute("href"))
            .filter((href) => href?.startsWith("/recipes/"));
    }

    it("starts with the remembered sort", () => {
        render(
            <RecipeList recipes={dated} tags={[]} recentCookDays={[]} cookedThisWeekIds={[]} initialSort="newest" />,
        );
        expect(cardOrder()).toEqual(["/recipes/2", "/recipes/3", "/recipes/1"]);
        expect(screen.getByRole("button", { name: "Řazení: Nejnovější" })).toBeTruthy();
    });

    it("re-sorts at once and saves the choice for the device", async () => {
        const user = userEvent.setup();
        render(
            <RecipeList
                recipes={dated}
                tags={[]}
                recentCookDays={[]}
                cookedThisWeekIds={[]}
                lastCookedAtById={{ 3: "2026-12-09T10:00:00.000Z" }}
            />,
        );
        expect(cardOrder()).toEqual(["/recipes/1", "/recipes/2", "/recipes/3"]);

        await user.click(screen.getByRole("button", { name: "Řazení: Podle názvu" }));
        await user.click(screen.getByRole("menuitemradio", { name: "Naposledy vařené" }));

        expect(cardOrder()).toEqual(["/recipes/3", "/recipes/1", "/recipes/2"]);
        expect(saveHomeSort).toHaveBeenCalledWith("cooked");
    });
});
