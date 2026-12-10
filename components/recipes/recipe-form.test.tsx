// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { createRecipe } from "@/lib/actions/create-recipe";
import { updateRecipe } from "@/lib/actions/update-recipe";
import type { ImportedRecipe } from "@/lib/import/claude-import";
import type { RecipeWithDetails } from "@/lib/types";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";

vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

const createRecipeMock = vi.mocked(createRecipe);
const updateRecipeMock = vi.mocked(updateRecipe);

const saveFailedMessage = "Recept se nepodařilo uložit. Zkus to znovu.";

const importedPancakes: ImportedRecipe = {
    name: "Palačinky",
    description: null,
    portions: 4,
    prepTimeMinutes: 30,
    imageUrl: null,
    noRecipeReason: null,
    ingredients: [{ name: "Mouka", amount: 500, amountMax: null, unit: "g", note: null }],
    steps: ["Smíchej mouku s mlékem."],
    tags: [],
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
    tags: ["Sladké"],
} as unknown as RecipeWithDetails;

const existingTags = ["Sladké", "Polévka"];

beforeEach(() => {
    createRecipeMock.mockReset();
    updateRecipeMock.mockReset();
});

afterEach(cleanup);

function renderNewForm(importedRecipe: ImportedRecipe | null = null) {
    const user = userEvent.setup();
    render(
        <RecipeForm
            defaultRecipe={null}
            importedRecipe={importedRecipe}
            onCancel={() => {}}
            existingTags={existingTags}
        />,
    );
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
        expect(JSON.parse(formData.get("tags") as string)).toEqual([]);
        expect(updateRecipeMock).not.toHaveBeenCalled();
    });

    it("adds a tag on Enter without submitting the form", async () => {
        const user = renderNewForm(importedPancakes);

        await user.type(screen.getByRole("textbox", { name: "Přidat štítek" }), "Česká{Enter}");

        expect(screen.getByRole("button", { name: "Odebrat štítek Česká" })).toBeTruthy();
        expect(createRecipeMock).not.toHaveBeenCalled();
    });

    it("submits the tag typed but not yet added with the others", async () => {
        const user = renderNewForm(importedPancakes);
        await user.click(screen.getByRole("button", { name: "Polévka" }));

        await user.type(screen.getByRole("textbox", { name: "Přidat štítek" }), "rychlovka");
        await user.click(screen.getByRole("button", { name: "Uložit" }));

        await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
        expect(JSON.parse(submittedFormData(createRecipeMock).get("tags") as string)).toEqual(["Polévka", "Rychlovka"]);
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
        render(<RecipeForm defaultRecipe={savedPancakes} existingTags={existingTags} />);

        await user.click(screen.getByRole("button", { name: "Uložit" }));

        await waitFor(() => expect(updateRecipeMock).toHaveBeenCalledTimes(1));
        expect(updateRecipeMock.mock.calls[0][0]).toBe(7);
        const formData = submittedFormData(updateRecipeMock);
        expect(formData.get("name")).toBe("Palačinky");
        expect(formData.get("hours")).toBe("1");
        expect(formData.get("minutes")).toBe("30");
        expect(JSON.parse(formData.get("tags") as string)).toEqual(["Sladké"]);
        expect(createRecipeMock).not.toHaveBeenCalled();
    });

    describe("source link", () => {
        const sharedPancakes = {
            ...savedPancakes,
            sourceUrl: "https://tiktok.com/@kuchar/video/1",
        } as RecipeWithDetails;

        it("sends the imported link with a new recipe without showing a field", async () => {
            const user = userEvent.setup();
            render(
                <RecipeForm
                    defaultRecipe={null}
                    importedRecipe={importedPancakes}
                    importedSourceUrl="https://recepty.cz/palacinky"
                    onCancel={() => {}}
                    existingTags={existingTags}
                />,
            );
            expect(screen.queryByLabelText("Odkaz na zdroj")).toBeNull();

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
            expect(submittedFormData(createRecipeMock).get("sourceUrl")).toBe("https://recepty.cz/palacinky");
        });

        it("sends an empty link for a manual recipe", async () => {
            const user = renderNewForm(importedPancakes);

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
            expect(submittedFormData(createRecipeMock).get("sourceUrl")).toBe("");
        });

        it("shows the saved link in the edit form and sends it back unchanged", async () => {
            const user = userEvent.setup();
            render(<RecipeForm defaultRecipe={sharedPancakes} existingTags={existingTags} />);

            expect(screen.getByLabelText<HTMLInputElement>("Odkaz na zdroj").value).toBe(
                "https://tiktok.com/@kuchar/video/1",
            );
            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(updateRecipeMock).toHaveBeenCalledTimes(1));
            expect(submittedFormData(updateRecipeMock).get("sourceUrl")).toBe("https://tiktok.com/@kuchar/video/1");
        });

        it("sends an empty link after the field is cleared", async () => {
            const user = userEvent.setup();
            render(<RecipeForm defaultRecipe={sharedPancakes} existingTags={existingTags} />);

            await user.clear(screen.getByLabelText("Odkaz na zdroj"));
            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(updateRecipeMock).toHaveBeenCalledTimes(1));
            expect(submittedFormData(updateRecipeMock).get("sourceUrl")).toBe("");
        });

        it("refuses a link that does not start with http(s)", async () => {
            const user = userEvent.setup();
            render(<RecipeForm defaultRecipe={sharedPancakes} existingTags={existingTags} />);

            await user.clear(screen.getByLabelText("Odkaz na zdroj"));
            await user.type(screen.getByLabelText("Odkaz na zdroj"), "recepty.cz/palacinky");
            await user.click(screen.getByRole("button", { name: "Uložit" }));

            expect(await screen.findByText("Zadej celý odkaz začínající https://")).toBeTruthy();
            expect(updateRecipeMock).not.toHaveBeenCalled();
        });
    });

    describe("amount range", () => {
        const savedEggs = {
            ...savedPancakes,
            ingredients: [{ id: 1, recipeId: 7, name: "Vejce", amount: 10, amountMax: 12, unit: "ks", note: null }],
        } as unknown as RecipeWithDetails;

        function amountMaxInputs() {
            return screen.getAllByLabelText<HTMLInputElement>("do");
        }

        function submittedIngredients(mock: typeof createRecipeMock | typeof updateRecipeMock) {
            return JSON.parse(submittedFormData(mock).get("ingredients") as string);
        }

        it("fills the upper end of a saved range and keeps it on save", async () => {
            const user = userEvent.setup();
            render(<RecipeForm defaultRecipe={savedEggs} existingTags={existingTags} />);
            expect(amountMaxInputs()[0].value).toBe("12");

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(updateRecipeMock).toHaveBeenCalledTimes(1));
            expect(submittedIngredients(updateRecipeMock)[0]).toEqual({
                name: "Vejce",
                amount: 10,
                amountMax: 12,
                unit: "ks",
            });
        });

        it("fills an imported range and drops an imported upper end below the amount", async () => {
            renderNewForm({
                ...importedPancakes,
                ingredients: [
                    { name: "Vejce", amount: 10, amountMax: 12, unit: "ks", note: null },
                    { name: "Mléko", amount: 500, amountMax: 300, unit: "ml", note: null },
                ],
            });

            expect(amountMaxInputs().map((input) => input.value)).toEqual(["12", "", ""]);
        });

        it("submits a typed upper end with a decimal comma", async () => {
            const user = renderNewForm(importedPancakes);

            await user.type(amountMaxInputs()[0], "750,5");
            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
            expect(submittedIngredients(createRecipeMock)[0]).toMatchObject({ amount: 500, amountMax: 750.5 });
        });

        it("refuses an upper end that is not above the amount", async () => {
            const user = renderNewForm(importedPancakes);

            await user.type(amountMaxInputs()[0], "400");
            await user.click(screen.getByRole("button", { name: "Uložit" }));

            expect(await screen.findByText("Musí být víc než množství")).toBeTruthy();
            await waitFor(() => expect(amountMaxInputs()[0].getAttribute("aria-invalid")).toBe("true"));
            expect(createRecipeMock).not.toHaveBeenCalled();
        });

        it("clears the range error once the amount is lowered", async () => {
            const user = renderNewForm(importedPancakes);
            await user.type(amountMaxInputs()[0], "400");
            await user.click(screen.getByRole("button", { name: "Uložit" }));
            expect(await screen.findByText("Musí být víc než množství")).toBeTruthy();

            const amountInput = document.querySelector<HTMLInputElement>('input[name="ingredients.0.amount"]')!;
            await user.clear(amountInput);
            await user.type(amountInput, "300");

            await waitFor(() => expect(screen.queryByText("Musí být víc než množství")).toBeNull());
        });

        it("refuses an upper end without an amount", async () => {
            const user = renderNewForm({
                ...importedPancakes,
                ingredients: [{ ...importedPancakes.ingredients[0], amount: null, unit: "špetka" }],
            });

            await user.type(amountMaxInputs()[0], "2");
            await user.click(screen.getByRole("button", { name: "Uložit" }));

            expect(await screen.findByText("Musí být víc než množství")).toBeTruthy();
            expect(createRecipeMock).not.toHaveBeenCalled();
        });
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

        function saveFailedAlert() {
            return screen.queryAllByRole("alert").find((alert) => alert.textContent === saveFailedMessage);
        }

        it("shows a message and enables the buttons again when saving fails", async () => {
            const save = deferred();
            createRecipeMock.mockReturnValue(save.promise);
            const user = renderNewForm(importedPancakes);

            await user.click(screen.getByRole("button", { name: "Uložit" }));
            await waitFor(() => expect(saveButton()).toHaveProperty("disabled", true));
            save.reject(new Error("Database is locked"));

            await waitFor(() => expect(saveFailedAlert()).toBeTruthy());
            expect(saveButton()).toHaveProperty("disabled", false);
            expect(saveButton().textContent).toContain("Uložit");
            expect(cancelButton()).toHaveProperty("disabled", false);
        });

        it("clears the failure message when saving again", async () => {
            createRecipeMock.mockRejectedValueOnce(new Error("Database is locked"));
            const retry = deferred();
            createRecipeMock.mockReturnValueOnce(retry.promise);
            const user = renderNewForm(importedPancakes);

            await user.click(screen.getByRole("button", { name: "Uložit" }));
            await waitFor(() => expect(saveFailedAlert()).toBeTruthy());

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(2));
            expect(saveFailedAlert()).toBeFalsy();
            retry.resolve();
            await waitFor(() => expect(saveButton()).toHaveProperty("disabled", false));
            expect(saveFailedAlert()).toBeFalsy();
        });

        // A server action that calls redirect() rejects on the client with Next's redirect error, which the
        // app router handles as an unhandled rejection. The test collects it instead of Vitest failing the run.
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

        it("passes the redirect after a successful save on to Next instead of showing a failure", async () => {
            createRecipeMock.mockImplementation(async () => redirect("/"));
            const user = renderNewForm(importedPancakes);

            await catchUnhandledRejections(async (rejections) => {
                await user.click(screen.getByRole("button", { name: "Uložit" }));

                await waitFor(() => expect(rejections).toHaveLength(1));
                expect(isRedirectError(rejections[0])).toBe(true);
            });
            expect(saveFailedAlert()).toBeFalsy();
        });

        it("turns the edit page's cancel link into a disabled button while saving", async () => {
            const save = deferred();
            updateRecipeMock.mockReturnValue(save.promise);
            const user = userEvent.setup();
            render(<RecipeForm defaultRecipe={savedPancakes} existingTags={existingTags} />);
            expect(screen.getByRole("link", { name: "Zrušit" }).getAttribute("href")).toBe("/recipes/7");

            await user.click(screen.getByRole("button", { name: "Uložit" }));

            await waitFor(() => expect(cancelButton()).toHaveProperty("disabled", true));
            expect(screen.queryByRole("link", { name: "Zrušit" })).toBeNull();

            save.resolve();

            await waitFor(() => expect(screen.getByRole("link", { name: "Zrušit" })).toBeTruthy());
        });
    });
});
