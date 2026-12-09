import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";
import {
    applyUpgradeProposal,
    buildUpgradeMessage,
    loadUpgradeRecipe,
    validateUpgradeProposal,
    type UpgradeProposal,
    type UpgradeRecipe,
} from "@/lib/recipes/recipe-upgrade";

async function insertRecipe(name = "Palačinky") {
    const [recipe] = await db.insert(recipes).values({ name, portions: 4 }).returning();
    const insertedIngredients = await db
        .insert(ingredients)
        .values([
            { recipeId: recipe.id, name: "Banán", amount: 2, amountMax: 3, unit: "ks", note: "zralé" },
            { recipeId: recipe.id, name: "Mouka", amount: 200, unit: "g", note: null },
        ])
        .returning();
    const insertedSteps = await db
        .insert(steps)
        .values([
            { recipeId: recipe.id, stepOrder: 1, content: "Smíchej" },
            { recipeId: recipe.id, stepOrder: 0, content: "Nachystej" },
        ])
        .returning();
    return { recipe, ingredients: insertedIngredients, steps: insertedSteps };
}

function echo(recipe: UpgradeRecipe): UpgradeProposal {
    return {
        steps: recipe.steps.map(({ id, content }) => ({ id, content })),
        ingredientNotes: recipe.ingredients.map(({ id, note }) => ({ id, note })),
    };
}

const sampleRecipe: UpgradeRecipe = {
    name: "Test",
    ingredients: [
        { id: 1, name: "Banán", amount: 2, amountMax: null, unit: "ks", note: "zralé" },
        { id: 2, name: "Mouka", amount: 200, amountMax: null, unit: "g", note: null },
    ],
    steps: [
        { id: 10, content: "A" },
        { id: 11, content: "B" },
    ],
};

beforeEach(async () => {
    await db.delete(recipes);
});

describe("loadUpgradeRecipe", () => {
    it("returns steps in stepOrder and ingredients by id", async () => {
        await insertRecipe();
        const [{ id }] = await db.select().from(recipes);

        const loaded = loadUpgradeRecipe(id);

        expect(loaded?.name).toBe("Palačinky");
        expect(loaded?.steps.map((step) => step.content)).toEqual(["Nachystej", "Smíchej"]);
        expect(loaded?.ingredients.map((ingredient) => ingredient.name)).toEqual(["Banán", "Mouka"]);
    });

    it("includes the upper end of an amount range, so the message shows it", async () => {
        const inserted = await insertRecipe();

        const loaded = loadUpgradeRecipe(inserted.recipe.id)!;

        expect(loaded.ingredients.map(({ amount, amountMax }) => [amount, amountMax])).toEqual([
            [2, 3],
            [200, null],
        ]);
        expect(buildUpgradeMessage(loaded)).toContain('"amount":2,"amountMax":3');
    });

    it("returns null for an unknown id", () => {
        expect(loadUpgradeRecipe(999999)).toBeNull();
    });
});

describe("buildUpgradeMessage", () => {
    it("wraps the recipe JSON and has no proposal without refine", () => {
        const message = buildUpgradeMessage(sampleRecipe);

        expect(message).toBe(`Recept:\n<recept>${JSON.stringify(sampleRecipe)}</recept>`);
        expect(message).not.toContain("<navrh>");
    });

    it("adds the proposal and the trimmed note when refining", () => {
        const proposal = echo(sampleRecipe);

        const message = buildUpgradeMessage(sampleRecipe, { proposal, note: "  máslo jen na formu  " });

        expect(message).toContain(`<navrh>${JSON.stringify(proposal)}</navrh>`);
        expect(message.endsWith("\nmáslo jen na formu")).toBe(true);
    });
});

describe("validateUpgradeProposal", () => {
    it("accepts an exact echo", () => {
        expect(validateUpgradeProposal(sampleRecipe, echo(sampleRecipe))).toBe(true);
    });

    it.each([
        ["unknown step id", (p: UpgradeProposal) => (p.steps[0].id = 99)],
        ["missing step", (p: UpgradeProposal) => p.steps.pop()],
        ["extra step", (p: UpgradeProposal) => p.steps.push({ id: 12, content: "C" })],
        ["swapped step order", (p: UpgradeProposal) => p.steps.reverse()],
        ["blank content", (p: UpgradeProposal) => (p.steps[0].content = "  ")],
        ["unknown ingredient id", (p: UpgradeProposal) => (p.ingredientNotes[0].id = 99)],
        ["duplicate ingredient id", (p: UpgradeProposal) => (p.ingredientNotes[1].id = p.ingredientNotes[0].id)],
        ["missing ingredient", (p: UpgradeProposal) => p.ingredientNotes.pop()],
        ["removed note", (p: UpgradeProposal) => (p.ingredientNotes[0].note = null)],
        ["blanked note", (p: UpgradeProposal) => (p.ingredientNotes[0].note = "  ")],
    ])("rejects %s", (_name, mutate) => {
        const proposal = echo(sampleRecipe);
        mutate(proposal);
        expect(validateUpgradeProposal(sampleRecipe, proposal)).toBe(false);
    });

    it("accepts a new note on an ingredient without one, in any order", () => {
        const proposal = echo(sampleRecipe);
        proposal.ingredientNotes[1].note = "{1} do těsta";
        proposal.ingredientNotes.reverse();
        expect(validateUpgradeProposal(sampleRecipe, proposal)).toBe(true);
    });

    it("accepts an empty recipe with an empty proposal", () => {
        const empty: UpgradeRecipe = { name: "Prázdný", ingredients: [], steps: [] };
        expect(validateUpgradeProposal(empty, { steps: [], ingredientNotes: [] })).toBe(true);
    });
});

describe("applyUpgradeProposal", () => {
    it("updates content and notes and keeps ids and other columns", async () => {
        const inserted = await insertRecipe();
        const recipe = loadUpgradeRecipe(inserted.recipe.id)!;
        const proposal = echo(recipe);
        proposal.steps[0].content = "  Nachystej {2} banány  ";
        proposal.ingredientNotes[1].note = "  prosátá  ";
        proposal.ingredientNotes[0].note = "zralé, rozmačkané";

        expect(applyUpgradeProposal(inserted.recipe.id, proposal)).toBe("saved");

        const storedSteps = await db.select().from(steps);
        expect(storedSteps.map((s) => [s.id, s.stepOrder, s.content]).sort()).toEqual(
            inserted.steps
                .map((s) => [s.id, s.stepOrder, s.id === recipe.steps[0].id ? "Nachystej {2} banány" : s.content])
                .sort(),
        );
        const storedIngredients = await db.select().from(ingredients);
        const banana = storedIngredients.find((i) => i.name === "Banán")!;
        const flour = storedIngredients.find((i) => i.name === "Mouka")!;
        expect(banana).toMatchObject({
            id: inserted.ingredients[0].id,
            amount: 2,
            unit: "ks",
            note: "zralé, rozmačkané",
        });
        expect(flour).toMatchObject({ id: inserted.ingredients[1].id, amount: 200, unit: "g", note: "prosátá" });
    });

    it("stores a blank new note as NULL", async () => {
        const inserted = await insertRecipe();
        const proposal = echo(loadUpgradeRecipe(inserted.recipe.id)!);
        proposal.ingredientNotes.find((e) => e.id === inserted.ingredients[1].id)!.note = "   ";

        expect(applyUpgradeProposal(inserted.recipe.id, proposal)).toBe("saved");

        const [flour] = await db.select().from(ingredients).where(eq(ingredients.id, inserted.ingredients[1].id));
        expect(flour.note).toBeNull();
    });

    it("returns stale and writes nothing when a step belongs to another recipe", async () => {
        const first = await insertRecipe();
        const second = await insertRecipe("Jiný");
        const proposal = echo(loadUpgradeRecipe(first.recipe.id)!);
        proposal.steps[0] = { id: second.steps[0].id, content: "Cizí" };
        proposal.steps[1].content = "Změněný platný krok";
        proposal.ingredientNotes[0].note = "změněná poznámka";

        expect(applyUpgradeProposal(first.recipe.id, proposal)).toBe("stale");

        const storedContents = (await db.select().from(steps)).map((s) => s.content);
        expect(storedContents).not.toContain("Cizí");
        expect(storedContents).not.toContain("Změněný platný krok");
        const [banana] = await db.select().from(ingredients).where(eq(ingredients.id, first.ingredients[0].id));
        expect(banana.note).toBe("zralé");
    });

    it("returns stale when the recipe was deleted", async () => {
        const inserted = await insertRecipe();
        const proposal = echo(loadUpgradeRecipe(inserted.recipe.id)!);
        await db.delete(recipes).where(eq(recipes.id, inserted.recipe.id));

        expect(applyUpgradeProposal(inserted.recipe.id, proposal)).toBe("stale");
    });
});
