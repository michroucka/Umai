// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MarkReviewed } from "@/components/recipes/mark-reviewed";
import { markRecipeReviewedAction } from "@/lib/actions/mark-recipe-reviewed";

vi.mock("@/lib/actions/mark-recipe-reviewed", () => ({ markRecipeReviewedAction: vi.fn() }));

afterEach(() => {
    cleanup();
    vi.mocked(markRecipeReviewedAction).mockReset();
});

describe("MarkReviewed", () => {
    it("calls the action once for a recipe that needs review", () => {
        vi.mocked(markRecipeReviewedAction).mockResolvedValue(undefined);

        const { rerender } = render(<MarkReviewed recipeId={5} needsReview />);
        rerender(<MarkReviewed recipeId={5} needsReview />);

        expect(markRecipeReviewedAction).toHaveBeenCalledExactlyOnceWith(5);
    });

    it("does nothing for a recipe that was already reviewed", () => {
        render(<MarkReviewed recipeId={5} needsReview={false} />);

        expect(markRecipeReviewedAction).not.toHaveBeenCalled();
    });
});
