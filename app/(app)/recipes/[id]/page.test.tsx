// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { requireDevice } from "@/lib/auth/session";
import RecipePage from "@/app/(app)/recipes/[id]/(detail)/page";
import EditRecipePage from "@/app/(app)/recipes/[id]/edit/page";

vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
    }),
    useRouter: vi.fn(() => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() })),
    usePathname: vi.fn(() => "/"),
    useParams: vi.fn(() => ({ id: "1" })),
}));
vi.mock("@/lib/actions/get-recipe-details", () => ({
    getRecipeDetails: vi.fn(async () => ({ ingredients: [], steps: [], tags: [], cookNotes: [] })),
}));
vi.mock("@/lib/auth/session", () => ({ requireDevice: vi.fn() }));
vi.mock("@/lib/actions/delete-recipe", () => ({ deleteRecipe: vi.fn() }));
vi.mock("@/lib/actions/create-recipe", () => ({ createRecipe: vi.fn() }));
vi.mock("@/lib/actions/update-recipe", () => ({ updateRecipe: vi.fn() }));

beforeEach(async () => {
    await db.delete(recipes);
    vi.mocked(notFound).mockClear();
});

afterEach(cleanup);

const pages = [
    ["RecipePage", RecipePage],
    ["EditRecipePage", EditRecipePage],
] as const;

function paramsFor(id: string) {
    return { params: Promise.resolve({ id }) };
}

describe.each(pages)("%s", (_, Page) => {
    it("redirects a device that is not paired (any more) before reading the recipe", async () => {
        const [recipe] = await db.insert(recipes).values({ name: "Guláš", portions: 4 }).returning();
        vi.mocked(requireDevice).mockRejectedValueOnce(new Error("NEXT_REDIRECT;/pair"));

        await expect(Page(paramsFor(String(recipe.id)))).rejects.toThrow("NEXT_REDIRECT;/pair");
        expect(notFound).not.toHaveBeenCalled();
    });

    it("calls notFound() for an id that is not in the database", async () => {
        await expect(Page(paramsFor("999"))).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
        expect(notFound).toHaveBeenCalledOnce();
    });

    it("calls notFound() for an id that is not a number", async () => {
        await expect(Page(paramsFor("palacinky"))).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
        expect(notFound).toHaveBeenCalledOnce();
    });

    it("renders an existing recipe without calling notFound()", async () => {
        const [recipe] = await db.insert(recipes).values({ name: "Guláš", portions: 4 }).returning();

        render(await Page(paramsFor(String(recipe.id))));

        expect(notFound).not.toHaveBeenCalled();
        expect(screen.queryByText("Recept nebyl nalezen")).toBeNull();
    });
});

describe("EditRecipePage", () => {
    it("shows the recipe being edited in the form", async () => {
        const [recipe] = await db.insert(recipes).values({ name: "Guláš", portions: 4 }).returning();

        render(await EditRecipePage(paramsFor(String(recipe.id))));

        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Upravit recept");
        expect(screen.getByLabelText<HTMLInputElement>("Název receptu").value).toBe("Guláš");
    });
});
