// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IMPORT_REQUEST_ERROR, RecipeAddFlow } from "@/components/recipes/recipe-add-flow";
import { importRecipe, importRecipeFromPhotos } from "@/lib/actions/import-recipe";
import type { ImportedRecipe, ImportResult } from "@/lib/import/claude-import";
import { resizePhoto } from "@/lib/import/resize-photo";
import { createRecipe } from "@/lib/actions/create-recipe";

vi.mock("@/lib/actions/import-recipe", () => ({ importRecipe: vi.fn(), importRecipeFromPhotos: vi.fn() }));
vi.mock("@/lib/import/resize-photo", () => ({ resizePhoto: vi.fn() }));
vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

// jsdom has no Next router: re-read window.location whenever history changes, as Next does for native pushState.
vi.mock("next/navigation", async () => {
    const { useSyncExternalStore } = await import("react");
    const historyChanged = "test:historychange";
    const originalPushState = window.history.pushState.bind(window.history);
    window.history.pushState = (...args: Parameters<History["pushState"]>) => {
        originalPushState(...args);
        window.dispatchEvent(new Event(historyChanged));
    };

    function subscribe(onChange: () => void) {
        window.addEventListener("popstate", onChange);
        window.addEventListener(historyChanged, onChange);
        return () => {
            window.removeEventListener("popstate", onChange);
            window.removeEventListener(historyChanged, onChange);
        };
    }

    return {
        useSearchParams: () => {
            const search = useSyncExternalStore(subscribe, () => window.location.search);
            return new URLSearchParams(search);
        },
        useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
        usePathname: () => window.location.pathname,
    };
});

const importRecipeMock = vi.mocked(importRecipe);
const importRecipeFromPhotosMock = vi.mocked(importRecipeFromPhotos);
const resizePhotoMock = vi.mocked(resizePhoto);

const importedPancakes: ImportedRecipe = {
    name: "Palačinky",
    description: null,
    portions: 4,
    prepTimeMinutes: 30,
    imageUrl: null,
    noRecipeReason: null,
    ingredients: [
        { name: "Mouka", amount: 500, amountMax: null, unit: "g", note: null },
        { name: "Mléko", amount: 0.5, amountMax: null, unit: "l", note: null },
    ],
    steps: ["Smíchej {500 g} mouky s mlékem."],
    tags: ["Sladké"],
};

beforeEach(() => {
    window.history.replaceState(null, "", "/recipes/new");
    importRecipeMock.mockReset();
    importRecipeFromPhotosMock.mockReset();
    resizePhotoMock.mockReset();
    resizePhotoMock.mockImplementation(async (file) => `b64-${file.name}`);
    // jsdom has no object URLs.
    URL.createObjectURL = vi.fn((file: Blob) => `blob:${(file as File).name}`);
    URL.revokeObjectURL = vi.fn();
});

afterEach(cleanup);

function renderFlow() {
    const user = userEvent.setup();
    render(<RecipeAddFlow existingTags={[]} />);
    return user;
}

function navigateHistoryTo(url: string) {
    act(() => {
        window.history.replaceState(null, "", url);
        window.dispatchEvent(new PopStateEvent("popstate"));
    });
}

function nameField() {
    return screen.getByLabelText<HTMLInputElement>("Název receptu");
}

function importButton() {
    return screen.getByRole<HTMLButtonElement>("button", { name: "Importovat" });
}

async function importFromLink(user: ReturnType<typeof userEvent.setup>, result: ImportResult) {
    importRecipeMock.mockResolvedValue(result);
    await user.type(screen.getByLabelText("Odkaz na recept"), "https://example.com/palacinky");
    await user.click(importButton());
}

function photoFiles(...names: string[]) {
    return names.map((name) => new File(["photo"], name, { type: "image/jpeg" }));
}

async function pickPhotos(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
    await user.upload(screen.getByLabelText("Přidat fotky"), photoFiles(...names));
}

describe("RecipeAddFlow", () => {
    it("starts on the import view with the link field", () => {
        renderFlow();

        expect(screen.getByRole("heading", { name: "Přidat" })).toBeTruthy();
        expect(screen.getByLabelText("Odkaz na recept")).toBeTruthy();
        expect(screen.queryByLabelText("Název receptu")).toBeNull();
    });

    it("disables Importovat until something is entered", async () => {
        const user = renderFlow();

        expect(importButton().disabled).toBe(true);
        await user.type(screen.getByLabelText("Odkaz na recept"), "https://example.com");
        expect(importButton().disabled).toBe(false);
    });

    it("shows the recipe text field after switching to Text", async () => {
        const user = renderFlow();

        await user.click(screen.getByRole("button", { name: "Text" }));

        expect(screen.getByRole("button", { name: "Text" }).getAttribute("aria-pressed")).toBe("true");
        expect(screen.getByLabelText("Text receptu").tagName).toBe("TEXTAREA");
        expect(screen.queryByLabelText("Odkaz na recept")).toBeNull();
    });

    it("sends the pasted text and the optional instructions to the import", async () => {
        const user = renderFlow();
        importRecipeMock.mockResolvedValue({ ok: true, recipe: importedPancakes });

        await user.click(screen.getByRole("button", { name: "Text" }));
        await user.type(screen.getByLabelText("Text receptu"), "Palačinky z mouky a mléka");
        await user.type(screen.getByLabelText("Doplňující pokyny (nepovinné)"), "na 2 porce");
        await user.click(importButton());

        expect(importRecipeMock).toHaveBeenCalledWith("Palačinky z mouky a mléka", "na 2 porce");
    });

    it("opens an empty form after Ručně", async () => {
        const user = renderFlow();

        await user.click(screen.getByRole("button", { name: "Ručně" }));

        expect(window.location.search).toBe("?form");
        expect(screen.getByRole("heading", { name: "Nový recept" })).toBeTruthy();
        expect(nameField().value).toBe("");
    });

    it("opens the form prefilled with the imported recipe", async () => {
        const user = renderFlow();

        await importFromLink(user, { ok: true, recipe: importedPancakes });

        expect(await screen.findByDisplayValue("Palačinky")).toBe(nameField());
        expect(screen.getByDisplayValue("Mouka")).toBeTruthy();
        expect(screen.getByDisplayValue("Mléko")).toBeTruthy();
        expect(window.location.search).toBe("?form");
    });

    it("saves the imported link with the recipe", async () => {
        const createRecipeMock = vi.mocked(createRecipe);
        createRecipeMock.mockReset();
        const user = renderFlow();
        await importFromLink(user, {
            ok: true,
            recipe: importedPancakes,
            sourceUrl: "https://example.com/palacinky",
        });
        await screen.findByDisplayValue("Palačinky");

        await user.click(screen.getByRole("button", { name: "Uložit" }));
        await vi.waitFor(() => expect(createRecipeMock).toHaveBeenCalledTimes(1));
        expect((createRecipeMock.mock.calls[0][0] as FormData).get("sourceUrl")).toBe("https://example.com/palacinky");
    });

    it("stays on the import view and shows the error when the import fails", async () => {
        const user = renderFlow();

        await importFromLink(user, { ok: false, error: "Stránku se nepodařilo načíst." });

        expect((await screen.findByRole("alert")).textContent).toBe("Stránku se nepodařilo načíst.");
        expect(screen.getByLabelText("Odkaz na recept")).toBeTruthy();
        expect(screen.queryByLabelText("Název receptu")).toBeNull();
        expect(window.location.search).toBe("");
    });

    it("shows an error instead of crashing when the import request fails", async () => {
        const user = renderFlow();
        importRecipeMock.mockRejectedValue(new Error("Failed to fetch"));

        await user.type(screen.getByLabelText("Odkaz na recept"), "https://example.com/recept");
        await user.click(screen.getByRole("button", { name: "Importovat" }));

        expect((await screen.findByRole("alert")).textContent).toBe(IMPORT_REQUEST_ERROR);
        expect(screen.getByLabelText("Odkaz na recept")).toBeTruthy();
    });

    it("returns to the import view on back and shows the imported form again on forward", async () => {
        const user = renderFlow();
        await importFromLink(user, { ok: true, recipe: importedPancakes });
        await screen.findByDisplayValue("Palačinky");

        navigateHistoryTo("/recipes/new");
        expect(screen.getByLabelText<HTMLInputElement>("Odkaz na recept").value).toBe("https://example.com/palacinky");
        expect(screen.queryByLabelText("Název receptu")).toBeNull();

        navigateHistoryTo("/recipes/new?form");
        expect(nameField().value).toBe("Palačinky");
        expect(importRecipeMock).toHaveBeenCalledTimes(1);
    });

    it("opens an empty form after Ručně even when a recipe was imported before", async () => {
        const user = renderFlow();
        await importFromLink(user, { ok: true, recipe: importedPancakes });
        await screen.findByDisplayValue("Palačinky");
        navigateHistoryTo("/recipes/new");

        await user.click(screen.getByRole("button", { name: "Ručně" }));

        expect(nameField().value).toBe("");
    });

    it("goes back to the import view on Zrušit", async () => {
        const user = renderFlow();
        await user.click(screen.getByRole("button", { name: "Ručně" }));

        await user.click(screen.getAllByRole("button", { name: "Zrušit" })[0]);

        expect(window.location.search).toBe("");
        expect(screen.getByLabelText("Odkaz na recept")).toBeTruthy();
    });

    it("switches the import tips with the Odkaz/Text tab", async () => {
        const user = renderFlow();
        const tips = () => within(screen.getByRole("complementary", { name: "Tipy" }));

        expect(tips().getByRole("heading", { name: "Které odkazy fungují" })).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "Text" }));

        expect(tips().getByRole("heading", { name: "Jakýkoli text" })).toBeTruthy();
        expect(tips().queryByRole("heading", { name: "Které odkazy fungují" })).toBeNull();
    });

    it("shows the form tips in the form view", async () => {
        const user = renderFlow();

        await user.click(screen.getByRole("button", { name: "Ručně" }));

        const tips = within(screen.getByRole("complementary", { name: "Tipy" }));
        expect(tips.getByRole("heading", { name: "Množství, která se přepočítají" })).toBeTruthy();
    });

    describe("photo source", () => {
        it("imports the picked photos in order with the instructions", async () => {
            const user = renderFlow();
            importRecipeFromPhotosMock.mockResolvedValue({ ok: true, recipe: importedPancakes });

            await user.click(screen.getByRole("button", { name: "Fotka" }));
            await pickPhotos(user, "a.jpg", "b.jpg");
            await user.type(screen.getByLabelText("Doplňující pokyny (nepovinné)"), "bez cibule");
            await user.click(importButton());

            expect(importRecipeFromPhotosMock).toHaveBeenCalledWith(["b64-a.jpg", "b64-b.jpg"], "bez cibule");
            expect(await screen.findByDisplayValue("Palačinky")).toBe(nameField());
            expect(importRecipeMock).not.toHaveBeenCalled();
        });

        it("removes a photo", async () => {
            const user = renderFlow();
            importRecipeFromPhotosMock.mockResolvedValue({ ok: true, recipe: importedPancakes });

            await user.click(screen.getByRole("button", { name: "Fotka" }));
            await pickPhotos(user, "a.jpg", "b.jpg");
            await user.click(screen.getByRole("button", { name: "Odebrat fotku 1" }));

            expect(screen.getByText("1/8")).toBeTruthy();
            await user.click(importButton());
            expect(importRecipeFromPhotosMock).toHaveBeenCalledWith(["b64-b.jpg"], "");
        });

        it("keeps only 8 photos", async () => {
            const user = renderFlow();

            await user.click(screen.getByRole("button", { name: "Fotka" }));
            await pickPhotos(user, ...Array.from({ length: 9 }, (_, index) => `${index + 1}.jpg`));

            expect(screen.getByText("8/8")).toBeTruthy();
            expect(screen.getByText("Najednou jde nahrát nejvýš 8 fotek.")).toBeTruthy();
            expect(screen.queryByRole("button", { name: "Přidat fotky" })).toBeNull();
            expect(screen.getAllByRole("button", { name: /^Odebrat fotku/ })).toHaveLength(8);
        });

        it("disables Importovat without photos", async () => {
            const user = renderFlow();

            await user.click(screen.getByRole("button", { name: "Fotka" }));

            expect(screen.getByText("0/8")).toBeTruthy();
            expect(importButton().disabled).toBe(true);
            await pickPhotos(user, "a.jpg");
            expect(importButton().disabled).toBe(false);
        });

        it("shows an error when a photo cannot be read", async () => {
            const user = renderFlow();
            resizePhotoMock.mockRejectedValueOnce(new Error("decode failed"));

            await user.click(screen.getByRole("button", { name: "Fotka" }));
            await pickPhotos(user, "a.heic");
            await user.click(importButton());

            expect((await screen.findByRole("alert")).textContent).toBe(
                "Fotku se nepodařilo načíst. Zkus ji vyfotit znovu.",
            );
            expect(importRecipeFromPhotosMock).not.toHaveBeenCalled();
        });

        it("keeps the photos after going back from the form", async () => {
            const user = renderFlow();
            importRecipeFromPhotosMock.mockResolvedValue({ ok: true, recipe: importedPancakes });
            await user.click(screen.getByRole("button", { name: "Fotka" }));
            await pickPhotos(user, "a.jpg", "b.jpg");
            await user.click(importButton());
            await screen.findByDisplayValue("Palačinky");

            navigateHistoryTo("/recipes/new");

            expect(screen.getByText("2/8")).toBeTruthy();
            expect(screen.getByRole("button", { name: "Odebrat fotku 2" })).toBeTruthy();
        });

        it("shows the photo tips", async () => {
            const user = renderFlow();
            const tips = () => within(screen.getByRole("complementary", { name: "Tipy" }));

            await user.click(screen.getByRole("button", { name: "Fotka" }));

            expect(tips().getByRole("heading", { name: "Jak fotit" })).toBeTruthy();
            expect(tips().getByRole("heading", { name: "Ručně psané recepty" })).toBeTruthy();
        });
    });
});
