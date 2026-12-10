import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { markRecipeReviewed } from "@/lib/recipes/review";

async function needsReview(recipeId: number) {
    const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, recipeId) });
    return recipe?.needsReview;
}

beforeEach(async () => {
    await db.delete(recipes);
});

describe("markRecipeReviewed", () => {
    it("clears the flag of that recipe only", async () => {
        const [shared, other] = await db
            .insert(recipes)
            .values([
                { name: "Sdílený", portions: 2, needsReview: true },
                { name: "Jiný", portions: 2, needsReview: true },
            ])
            .returning();

        await markRecipeReviewed(shared.id);

        expect(await needsReview(shared.id)).toBe(false);
        expect(await needsReview(other.id)).toBe(true);
    });
});
