import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { ingredients, recipes } from "@/db/schema";
import { getIngredientNamesByRecipe } from "@/lib/recipes/ingredient-names";

describe("getIngredientNamesByRecipe", () => {
    it("groups ingredient names by recipe", async () => {
        const [first] = await db.insert(recipes).values({ name: "Kulajda", portions: 4 }).returning();
        const [second] = await db.insert(recipes).values({ name: "Bez surovin", portions: 2 }).returning();
        await db.insert(ingredients).values([
            { recipeId: first.id, name: "Brambory", unit: "g" },
            { recipeId: first.id, name: "Houby", unit: "g" },
        ]);

        const namesByRecipe = await getIngredientNamesByRecipe();

        expect(namesByRecipe.get(first.id)).toEqual(["Brambory", "Houby"]);
        expect(namesByRecipe.get(second.id)).toBeUndefined();
    });
});
