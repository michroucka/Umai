// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { createRecipe } from "@/lib/actions/create-recipe";
import { updateRecipe } from "@/lib/actions/update-recipe";
import type { ImportedRecipe } from "@/lib/actions/import-recipe";
import type { RecipeWithDetails } from "@/lib/types";

vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

const createRecipeMock = vi.mocked(createRecipe);
const updateRecipeMock = vi.mocked(updateRecipe);

const importedPancakes: ImportedRecipe = {
    name: "Palačinky",
    description: null,
    portions: 4,
    prepTimeMinutes: 30,
    imageUrl: null,
    ingredients: [{ name: "Mouka", amount: 500, unit: "g", note: null }],
    steps: ["Smíchej mouku s mlékem."],
};

const savedPancakes = {
    id: 7,
    name: "Palačinky",
    description: null,
    portions: 4,
    prepTime: 90,
    image: null,
    ingredients: [{ id: 1, recipeId: 7, position: 0, name: "Mouka", amount: 500, unit: "g", note: null }],
    steps: [{ id: 1, recipeId: 7, position: 0, content: "Smíchej mouku s mlékem." }],
} as unknown as RecipeWithDetails;

beforeEach(() => {
    createRecipeMock.mockReset();
    updateRecipeMock.mockReset();
});

afterEach(cleanup);

function renderNewForm(importedRecipe: ImportedRecipe | null = null) {
    const user = userEvent.setup();
    render(<RecipeForm defaultRecipe={null} importedRecipe={importedRecipe} onCancel={() => {}} />);
    return user;
}

function ingredientNameInputs() {
    return Array.from(document.querySelectorAll<HTMLInputElement>('input[name^="ingredients."][name$=".name"]'));
}

function hoursInput() {
    return document.querySelector<HTMLInputElement>('input[name="hours"]')!;
}

function minutesInput() {
    return document.querySelector<HTMLInputElement>('input[name="minutes"]')!;
}

function submittedFormData(mock: typeof createRecipeMock | typeof updateRecipeMock) {
    const formData = mock.mock.calls[0].at(-1);
    if (!(formData instanceof FormData)) throw new Error("No FormData submitted");
    return formData;
}

describe("RecipeForm", () => {
    it("adds a new empty ingredient row after typing into the last empty one", async () => {
        const user = renderNewForm();
        expect(ingredientNameInputs()).toHaveLength(1);

        await user.type(ingredientNameInputs()[0], "Mouka");

        const rows = ingredientNameInputs();
        expect(rows).toHaveLength(2);
        expect(rows[0].value).toBe("Mouka");
        expect(rows[1].value).toBe("");
    });

    // Number inputs are changed directly, as the browser's spin buttons do, so 59 + 1 and 0 - 1 arrive in one change.
    it("carries 60 minutes over into an hour", () => {
        renderNewForm();

        fireEvent.change(minutesInput(), { target: { value: "60" } });

        expect(hoursInput().value).toBe("1");
        expect(minutesInput().value).toBe("0");
    });

    it("borrows an hour when minutes go below zero", () => {
        renderNewForm();
        fireEvent.change(hoursInput(), { target: { value: "2" } });

        fireEvent.change(minutesInput(), { target: { value: "-1" } });

        expect(hoursInput().value).toBe("1");
        expect(minutesInput().value).toBe("59");
    });

    it("keeps zero minutes when there is no hour to borrow", () => {
        renderNewForm();

        fireEvent.change(minutesInput(), { target: { value: "-1" } });

        expect(hoursInput().value).toBe("0");
        expect(minutesInput().value).toBe("0");
    });

    it("creates the recipe with the entered values", async () => {
        const user = renderNewForm(importedPancakes);

        await user.click(screen.getByRole("button", { name: "Uložit" }));

        await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
        const formData = submittedFormData(createRecipeMock);
        expect(formData.get("name")).toBe("Palačinky");
        expect(formData.get("portions")).toBe("4");
        expect(formData.get("hours")).toBe("0");
        expect(formData.get("minutes")).toBe("30");
        expect(JSON.parse(formData.get("ingredients") as string)).toEqual([
            { name: "Mouka", amount: 500, unit: "g" },
            { name: "", unit: "" },
        ]);
        expect(JSON.parse(formData.get("steps") as string)).toEqual([{ content: "Smíchej mouku s mlékem." }]);
        expect(updateRecipeMock).not.toHaveBeenCalled();
    });

    it("submits the portions changed with the stepper without submitting on each click", async () => {
        const user = renderNewForm(importedPancakes);
        const portions = screen.getByRole("group", { name: "Počet porcí" });

        await user.click(within(portions).getByRole("button", { name: "Přidat porci" }));
        await user.click(within(portions).getByRole("button", { name: "Přidat porci" }));
        expect(createRecipeMock).not.toHaveBeenCalled();
        await user.click(screen.getByRole("button", { name: "Uložit" }));

        await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
        expect(submittedFormData(createRecipeMock).get("portions")).toBe("6");
    });

    it("updates the edited recipe by its id", async () => {
        const user = userEvent.setup();
        render(<RecipeForm defaultRecipe={savedPancakes} />);

        await user.click(screen.getByRole("button", { name: "Uložit" }));

        await waitFor(() => expect(updateRecipeMock).toHaveBeenCalledTimes(1));
        expect(updateRecipeMock.mock.calls[0][0]).toBe(7);
        const formData = submittedFormData(updateRecipeMock);
        expect(formData.get("name")).toBe("Palačinky");
        expect(formData.get("hours")).toBe("1");
        expect(formData.get("minutes")).toBe("30");
        expect(createRecipeMock).not.toHaveBeenCalled();
    });

    describe("while saving", () => {
        function deferred() {
            let resolve!: () => void;
            let reject!: (error: Error) => void;
            const promise = new Promise<void>((res, rej) => {
                resolve = res;
                reject = rej;
            });
            return { promise, resolve, reject };
        }

        function saveButton() {
            return screen.getByRole("button", { name: /^(Uložit|Ukládám…)$/ });
        }

        function cancelButton() {
            return screen.getByRole("button", { name: "Zrušit" });
        }

        it("shows Ukládám… and disables both buttons until the new recipe is saved", async () => {
            const save = deferred();
            createRecipeMock.mockReturnValue(save.promise);
            const user = renderNewForm(importedPancakes);

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(saveButton().textContent).toContain("Ukládám…"));
            expect(saveButton()).toHaveProperty("disabled", true);
            expect(cancelButton()).toHaveProperty("disabled", true);

            save.resolve();

            await waitFor(() => expect(saveButton().textContent).toContain("Uložit"));
            expect(saveButton()).toHaveProperty("disabled", false);
            expect(cancelButton()).toHaveProperty("disabled", false);
        });

        // react-hook-form rethrows what the submit handler throws, and the form has no error UI yet, so in the
        // browser the failure stays an unhandled rejection. The test catches it instead of Vitest failing the run.
        async function catchUnhandledRejections(run: (rejections: unknown[]) => Promise<void>) {
            const rejections: unknown[] = [];
            const vitestListeners = process.listeners("unhandledRejection");
            const collect = (reason: unknown) => rejections.push(reason);
            process.removeAllListeners("unhandledRejection");
            process.on("unhandledRejection", collect);
            try {
                await run(rejections);
            } finally {
                process.off("unhandledRejection", collect);
                for (const listener of vitestListeners) process.on("unhandledRejection", listener);
            }
        }

        it("enables the buttons again when saving fails", async () => {
            const save = deferred();
            createRecipeMock.mockReturnValue(save.promise);
            const user = renderNewForm(importedPancakes);

            await user.click(screen.getByRole("button", { name: "Uložit" }));
            await waitFor(() => expect(saveButton()).toHaveProperty("disabled", true));

            await catchUnhandledRejections(async (rejections) => {
                save.reject(new Error("Database is locked"));

                await waitFor(() => expect(rejections).toEqual([new Error("Database is locked")]));
            });
            expect(saveButton()).toHaveProperty("disabled", false);
            expect(saveButton().textContent).toContain("Uložit");
            expect(cancelButton()).toHaveProperty("disabled", false);
        });

        it("turns the edit page's cancel link into a disabled button while saving", async () => {
            const save = deferred();
            updateRecipeMock.mockReturnValue(save.promise);
            const user = userEvent.setup();
            render(<RecipeForm defaultRecipe={savedPancakes} />);
            expect(screen.getByRole("link", { name: "Zrušit" }).getAttribute("href")).toBe("/recipes/7");

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(cancelButton()).toHaveProperty("disabled", true));
            expect(screen.queryByRole("link", { name: "Zrušit" })).toBeNull();

            save.resolve();

            await waitFor(() => expect(screen.getByRole("link", { name: "Zrušit" })).toBeTruthy());
        });
    });
});
