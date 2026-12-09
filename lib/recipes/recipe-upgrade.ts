import { and, asc, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";

export type UpgradeRecipe = {
    name: string;
    ingredients: {
        id: number;
        name: string;
        amount: number | null;
        amountMax: number | null;
        unit: string;
        note: string | null;
    }[];
    steps: { id: number; content: string }[];
};

export type UpgradeProposal = {
    steps: { id: number; content: string }[];
    ingredientNotes: { id: number; note: string | null }[];
};

export const upgradeProposalSchema = z.object({
    steps: z
        .array(
            z.object({
                id: z.number().int().describe("Id kroku z receptu"),
                content: z
                    .string()
                    .describe(
                        'Text kroku; každé množství suroviny ve {složených závorkách}, např. "Nakrájejte {1} cibuli"',
                    ),
            }),
        )
        .describe("Všechny kroky receptu ve stejném pořadí a se stejnými id"),
    ingredientNotes: z
        .array(
            z.object({
                id: z.number().int().describe("Id suroviny z receptu"),
                note: z
                    .string()
                    .nullable()
                    .describe(
                        'Poznámka k surovině, nebo null, pokud žádnou nemá; množství ve {složených závorkách}, např. "cca {85 g}"',
                    ),
            }),
        )
        .describe("Poznámky všech surovin receptu se stejnými id"),
}) satisfies z.ZodType<UpgradeProposal>;

const isBlank = (text: string | null) => text === null || text.trim() === "";

export function loadUpgradeRecipe(recipeId: number): UpgradeRecipe | null {
    const recipe = db.select({ name: recipes.name }).from(recipes).where(eq(recipes.id, recipeId)).get();
    if (!recipe) return null;

    const recipeIngredients = db
        .select({
            id: ingredients.id,
            name: ingredients.name,
            amount: ingredients.amount,
            amountMax: ingredients.amountMax,
            unit: ingredients.unit,
            note: ingredients.note,
        })
        .from(ingredients)
        .where(eq(ingredients.recipeId, recipeId))
        .orderBy(asc(ingredients.id))
        .all();
    const recipeSteps = db
        .select({ id: steps.id, content: steps.content })
        .from(steps)
        .where(eq(steps.recipeId, recipeId))
        .orderBy(asc(steps.stepOrder))
        .all();

    return { name: recipe.name, ingredients: recipeIngredients, steps: recipeSteps };
}

export function buildUpgradeMessage(recipe: UpgradeRecipe, refine?: { proposal: UpgradeProposal; note: string }) {
    const base = `Recept:\n<recept>${JSON.stringify(recipe)}</recept>`;
    if (!refine) return base;
    return `${base}\n\nAktuální návrh:\n<navrh>${JSON.stringify(refine.proposal)}</navrh>\n\nPoznámka uživatele k návrhu (má přednost před pravidly):\n${refine.note.trim()}`;
}

export function validateUpgradeProposal(recipe: UpgradeRecipe, proposal: UpgradeProposal) {
    const sameSteps =
        proposal.steps.length === recipe.steps.length &&
        proposal.steps.every((step, index) => step.id === recipe.steps[index].id && !isBlank(step.content));
    if (!sameSteps) return false;

    const proposedNotes = new Map(proposal.ingredientNotes.map((entry) => [entry.id, entry.note]));
    if (proposedNotes.size !== proposal.ingredientNotes.length) return false;
    if (proposedNotes.size !== recipe.ingredients.length) return false;
    return recipe.ingredients.every((ingredient) => {
        if (!proposedNotes.has(ingredient.id)) return false;
        return isBlank(ingredient.note) || !isBlank(proposedNotes.get(ingredient.id) ?? null);
    });
}

export function applyUpgradeProposal(recipeId: number, proposal: UpgradeProposal): "saved" | "stale" {
    const recipe = loadUpgradeRecipe(recipeId);
    if (!recipe || !validateUpgradeProposal(recipe, proposal)) return "stale";

    db.transaction((tx) => {
        for (const step of proposal.steps) {
            tx.update(steps)
                .set({ content: step.content.trim() })
                .where(and(eq(steps.id, step.id), eq(steps.recipeId, recipeId)))
                .run();
        }
        for (const entry of proposal.ingredientNotes) {
            tx.update(ingredients)
                .set({ note: isBlank(entry.note) ? null : (entry.note as string).trim() })
                .where(and(eq(ingredients.id, entry.id), eq(ingredients.recipeId, recipeId)))
                .run();
        }
    });
    return "saved";
}
