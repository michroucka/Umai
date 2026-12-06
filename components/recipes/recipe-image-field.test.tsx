// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeForm } from "@/components/recipes/recipe-form";
import type { RecipeWithDetails } from "@/lib/types";

vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));
vi.mock("@/lib/actions/search-images", () => ({ searchImages: vi.fn(async () => []) }));

const previewObjectUrl = "blob:umai/preview";

const pancakesWithPhoto = {
    id: 7,
    name: "Palačinky",
    description: null,
    portions: 4,
    prepTime: 30,
    image: "/uploads/palacinky.jpg",
    ingredients: [{ id: 1, recipeId: 7, position: 0, name: "Mouka", amount: 500, unit: "g", note: null }],
    steps: [{ id: 1, recipeId: 7, position: 0, content: "Smíchej mouku s mlékem." }],
    tags: [],
} as unknown as RecipeWithDetails;

beforeEach(() => {
    URL.createObjectURL = vi.fn(() => previewObjectUrl);
    URL.revokeObjectURL = vi.fn();
});

afterEach(cleanup);

function renderForm(defaultRecipe: RecipeWithDetails | null = null) {
    const user = userEvent.setup();
    render(
        defaultRecipe ? (
            <RecipeForm defaultRecipe={defaultRecipe} existingTags={[]} />
        ) : (
            <RecipeForm defaultRecipe={null} importedRecipe={null} onCancel={() => {}} existingTags={[]} />
        ),
    );
    return user;
}

function photoPreview() {
    return document.querySelector<HTMLImageElement>('[data-slot="recipe-photo-preview"]');
}

function photoFileInput() {
    return document.querySelector<HTMLInputElement>('input[type="file"][name="image"]')!;
}

describe("RecipeImageField", () => {
    it("offers to pick a photo when the recipe has none", () => {
        renderForm();

        expect(screen.getByText("Vyfoť nebo vyber fotku")).toBeTruthy();
        expect(photoPreview()).toBeNull();
        expect(screen.queryByRole("button", { name: "Odebrat fotku" })).toBeNull();
    });

    it("previews a chosen photo and offers to remove it", async () => {
        const user = renderForm();

        await user.upload(photoFileInput(), new File(["photo"], "palacinky.jpg", { type: "image/jpeg" }));

        expect(photoPreview()?.getAttribute("src")).toBe(previewObjectUrl);
        expect(screen.getByRole("button", { name: "Odebrat fotku" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Změnit fotku" })).toBeTruthy();
        expect(screen.queryByText("Vyfoť nebo vyber fotku")).toBeNull();
    });

    it("returns to the empty picker after removing the photo", async () => {
        const user = renderForm();
        await user.upload(photoFileInput(), new File(["photo"], "palacinky.jpg", { type: "image/jpeg" }));

        await user.click(screen.getByRole("button", { name: "Odebrat fotku" }));

        expect(photoPreview()).toBeNull();
        expect(screen.getByText("Vyfoť nebo vyber fotku")).toBeTruthy();
    });

    it("shows the photo of an edited recipe", () => {
        renderForm(pancakesWithPhoto);

        expect(photoPreview()?.getAttribute("src")).toBe("/uploads/palacinky.jpg");
        expect(screen.getByRole("button", { name: "Odebrat fotku" })).toBeTruthy();
    });

    it("keeps the online image search available", () => {
        renderForm();

        expect(screen.getByRole("button", { name: "Hledat online" })).toBeTruthy();
    });
});
