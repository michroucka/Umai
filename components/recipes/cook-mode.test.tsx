// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "motion/react";
import { recordCook } from "@/lib/actions/record-cook";
import { readPrepChecks } from "@/lib/recipes/prep-checks";
import { Recipe } from "@/components/recipes/recipe";
import { TimersProvider } from "@/components/timers/timers-provider";
import type { RecipeWithDetails } from "@/lib/types";

vi.mock("@/lib/actions/delete-recipe", () => ({ deleteRecipe: vi.fn() }));
vi.mock("@/lib/actions/shopping", () => ({ addRecipeToShopping: vi.fn() }));
vi.mock("@/lib/actions/record-cook", () => ({ recordCook: vi.fn() }));
vi.mock("@/lib/actions/cook-notes", () => ({ saveCookNote: vi.fn() }));

beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true;
});

beforeEach(() => {
    vi.mocked(recordCook).mockReset().mockResolvedValue(1);
});

afterEach(cleanup);

const pancakes: RecipeWithDetails = {
    id: 1,
    name: "Palačinky",
    description: null,
    date: "2026-01-02T10:00:00.000Z",
    prepTime: 30,
    image: null,
    portions: 4,
    favorite: false,
    sourceUrl: null,
    needsReview: false,
    lastCookedAt: null,
    cookNotes: [],
    tags: [],
    ingredients: [
        { id: 1, recipeId: 1, name: "Mouka", amount: 500, amountMax: null, unit: "g", note: null },
        { id: 2, recipeId: 1, name: "Mléko", amount: 0.5, amountMax: null, unit: "l", note: null },
    ],
    steps: [
        { id: 1, recipeId: 1, stepOrder: 0, content: "Smíchej {500 g} mouky s mlékem." },
        { id: 2, recipeId: 1, stepOrder: 1, content: "Nech těsto odpočinout." },
        { id: 3, recipeId: 1, stepOrder: 2, content: "Peč na pánvi dozlatova." },
    ],
};

async function openCookMode(recipe = pancakes) {
    const user = userEvent.setup();
    render(<Recipe recipe={recipe} shoppingEntry={null} />, { wrapper: TimersProvider });
    await user.click(screen.getByRole("button", { name: "Vařit" }));
    return { user, cookMode: await screen.findByRole("dialog", { name: recipe.name }) };
}

function stepText(text: string) {
    return screen.findByText((_, element) => element?.tagName === "P" && element.textContent === text);
}

describe("Cook mode", () => {
    it("opens on the first step with its scaled amounts", async () => {
        const { user } = await openCookMode();

        expect(await stepText("Smíchej 500 g mouky s mlékem.")).toBeTruthy();
        expect(screen.getByText("Krok 1 z 3", { selector: "[aria-live]" })).toBeTruthy();
        expect(screen.getByRole<HTMLButtonElement>("button", { name: "Předchozí krok" }).disabled).toBe(true);

        await user.click(screen.getByRole("button", { name: "Ukončit vaření" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("moves between steps with the buttons and announces the step", async () => {
        const { user } = await openCookMode();

        await user.click(screen.getByRole("button", { name: /Další krok/ }));
        expect(await stepText("Nech těsto odpočinout.")).toBeTruthy();
        expect(screen.getByText("Krok 2 z 3", { selector: "[aria-live]" })).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "Předchozí krok" }));
        expect(await stepText("Smíchej 500 g mouky s mlékem.")).toBeTruthy();
    });

    it("switches steps with the arrow keys but not with a modifier held", async () => {
        const { user } = await openCookMode();

        await user.keyboard("{ArrowRight}");
        expect(await stepText("Nech těsto odpočinout.")).toBeTruthy();

        await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
        await user.keyboard("{ArrowLeft}");
        expect(await stepText("Smíchej 500 g mouky s mlékem.")).toBeTruthy();

        await user.keyboard("{ArrowLeft}");
        expect(await stepText("Smíchej 500 g mouky s mlékem.")).toBeTruthy();
    });

    it("ends on the hotovo screen, which returns to the detail", async () => {
        const { user } = await openCookMode();

        await user.keyboard("{ArrowRight}{ArrowRight}");
        await user.click(await screen.findByRole("button", { name: "Hotovo" }));

        expect(await screen.findByRole("heading", { name: "Dobrou chuť!" })).toBeTruthy();
        expect(screen.getByText("Hotovo", { selector: "[aria-live]" })).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "Zpět na recept" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(screen.getByRole("heading", { name: "Palačinky" })).toBeTruthy();
    });

    it("records the cook once, when the hotovo screen is reached", async () => {
        const { user } = await openCookMode();

        await user.keyboard("{ArrowRight}{ArrowRight}");
        expect(recordCook).not.toHaveBeenCalled();

        await user.click(await screen.findByRole("button", { name: "Hotovo" }));
        await screen.findByRole("heading", { name: "Dobrou chuť!" });
        expect(recordCook).toHaveBeenCalledExactlyOnceWith(pancakes.id);

        await user.click(screen.getByRole("button", { name: "Předchozí krok" }));
        await stepText("Peč na pánvi dozlatova.");
        await user.click(screen.getByRole("button", { name: "Hotovo" }));
        await screen.findByRole("heading", { name: "Dobrou chuť!" });
        expect(recordCook).toHaveBeenCalledTimes(1);
    });

    it("keeps the typed note when stepping back and forward again", async () => {
        const { user } = await openCookMode();
        await user.keyboard("{ArrowRight}{ArrowRight}");
        await user.click(await screen.findByRole("button", { name: "Hotovo" }));
        await user.type(await screen.findByLabelText("Poznámka na příště"), "více soli");

        await user.click(screen.getByRole("button", { name: "Předchozí krok" }));
        await stepText("Peč na pánvi dozlatova.");
        await user.click(screen.getByRole("button", { name: "Hotovo" }));

        expect((await screen.findByLabelText<HTMLTextAreaElement>("Poznámka na příště")).value).toBe("více soli");
    });

    it("tells that the note cannot be saved when recording the cook fails", async () => {
        vi.mocked(recordCook).mockRejectedValue(new Error("offline"));
        const { user } = await openCookMode();
        await user.keyboard("{ArrowRight}{ArrowRight}");
        await user.click(await screen.findByRole("button", { name: "Hotovo" }));

        expect(await screen.findByText("Poznámku teď nejde uložit")).toBeTruthy();
    });

    it("clears the detail ticks once the cook is finished", async () => {
        const user = userEvent.setup();
        render(<Recipe recipe={pancakes} shoppingEntry={null} />, { wrapper: TimersProvider });
        await user.click(screen.getByRole("checkbox", { name: "Nachystáno: Mouka" }));
        expect(readPrepChecks(window.localStorage, pancakes.id, Date.now())).toEqual([1]);

        await user.click(screen.getByRole("button", { name: "Vařit" }));
        await screen.findByRole("dialog", { name: pancakes.name });
        await user.keyboard("{ArrowRight}{ArrowRight}");
        await user.click(await screen.findByRole("button", { name: "Hotovo" }));
        await screen.findByRole("heading", { name: "Dobrou chuť!" });
        await user.click(screen.getByRole("button", { name: "Zpět na recept" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        expect(screen.getByRole("checkbox", { name: "Nachystáno: Mouka" }).getAttribute("aria-checked")).toBe("false");
        expect(readPrepChecks(window.localStorage, pancakes.id, Date.now())).toEqual([]);
        expect(window.localStorage.length).toBe(0);
    });

    it("still shows the hotovo screen when recording the cook fails", async () => {
        vi.mocked(recordCook).mockRejectedValue(new Error("offline"));
        const { user } = await openCookMode();

        await user.keyboard("{ArrowRight}{ArrowRight}");
        await user.click(await screen.findByRole("button", { name: "Hotovo" }));

        expect(await screen.findByRole("heading", { name: "Dobrou chuť!" })).toBeTruthy();
    });

    it("goes straight to the hotovo screen when the recipe has no steps", async () => {
        await openCookMode({ ...pancakes, steps: [] });

        expect(await screen.findByRole("heading", { name: "Dobrou chuť!" })).toBeTruthy();
    });

    it("lists the ingredients named in the step text", async () => {
        const { user } = await openCookMode();

        // jsdom ignores the breakpoints, so both the phone block and the desktop column are rendered.
        const [stepBlock] = screen.getAllByRole("heading", { name: "V tomto kroku" });
        const listed = within(stepBlock.parentElement!).getAllByRole("listitem");
        expect(listed.map((item) => item.textContent)).toEqual(["Mouka500 g", "Mléko500 ml"]);

        await user.keyboard("{ArrowRight}");
        expect(await screen.findByText("Žádné nové suroviny.")).toBeTruthy();
        expect(screen.getAllByRole("heading", { name: "V tomto kroku" })).toHaveLength(1);
    });

    it("checks off ingredients in the sheet and keeps them checked in the column", async () => {
        const { user } = await openCookMode();

        await user.click(screen.getByRole("button", { name: "Všechny suroviny" }));
        const sheet = await screen.findByRole("dialog", { name: "Suroviny" });
        const flour = within(sheet).getByRole("checkbox", { name: /Mouka/ });
        await user.click(flour);
        expect(flour.getAttribute("aria-checked")).toBe("true");

        // arrow keys stay with the open sheet
        await user.keyboard("{ArrowRight}");
        await user.click(within(sheet).getByRole("button", { name: "Zavřít" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Suroviny" })).toBeNull());

        expect(await stepText("Smíchej 500 g mouky s mlékem.")).toBeTruthy();
        const column = screen.getByRole("complementary", { name: "Suroviny" });
        expect(within(column).getByRole("checkbox", { name: /Mouka/ }).getAttribute("aria-checked")).toBe("true");
    });

    it("shows the amounts for the portions chosen on the detail", async () => {
        const user = userEvent.setup();
        render(<Recipe recipe={pancakes} shoppingEntry={null} />, { wrapper: TimersProvider });

        await user.click(screen.getByRole("button", { name: "Přidat porci" }));
        await user.click(screen.getByRole("button", { name: "Vařit" }));

        expect(await stepText("Smíchej 625 g mouky s mlékem.")).toBeTruthy();
    });
});
