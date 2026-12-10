import { z } from "zod";

const backupIngredientSchema = z.object({
    name: z.string().max(500),
    note: z.string().max(2000).nullable(),
    amount: z.number().nullable(),
    amountMax: z.number().nullable(),
    unit: z.string().max(100),
});

const backupCookSchema = z.object({
    cookedAt: z.string().max(100),
    note: z.string().max(5000).nullable(),
});

const backupRecipeSchema = z.object({
    name: z.string().min(1).max(500),
    description: z.string().max(20000).nullable(),
    date: z.string().max(100).nullable(),
    prepTime: z.number().int().nullable(),
    image: z.string().max(500).nullable(),
    portions: z.number().int(),
    favorite: z.boolean(),
    sourceUrl: z.string().max(5000).nullable(),
    needsReview: z.boolean(),
    ingredients: z.array(backupIngredientSchema).max(1000),
    steps: z.array(z.object({ content: z.string().max(20000) })).max(1000),
    tags: z.array(z.string().max(200)).max(100),
    cooks: z.array(backupCookSchema).max(10000),
});

export const backupSchema = z.object({
    version: z.literal(1),
    exportedAt: z.string().max(100),
    recipes: z.array(backupRecipeSchema),
});

export type Backup = z.infer<typeof backupSchema>;
export type BackupRecipe = Backup["recipes"][number];

export function parseBackup(text: string): Backup | null {
    let json: unknown;
    try {
        json = JSON.parse(text);
    } catch {
        return null;
    }
    const result = backupSchema.safeParse(json);
    return result.success ? result.data : null;
}
