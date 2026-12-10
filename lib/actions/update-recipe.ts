"use server";

import { saveImage } from "@/lib/recipes/recipe-utils";
import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";
import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { parsePrepTime } from "@/lib/utils";
import { normalizeAmountMax } from "@/lib/recipes/amount-range";
import { requireDevice } from "@/lib/auth/session";
import { parseTagsField } from "@/lib/recipes/tag-names";
import { deleteUnusedTags, setRecipeTags } from "@/lib/recipes/tags";
import { parseSourceUrlField } from "@/lib/recipes/source-link";

export async function updateRecipe(recipeId: number, data: FormData) {
    await requireDevice();
    const ing = (JSON.parse(data.get("ingredients") as string) as RecipeFormValues["ingredients"]).filter(
        (i) => i.name.trim() !== "",
    );
    const stp = (JSON.parse(data.get("steps") as string) as RecipeFormValues["steps"]).filter(
        (s) => s.content.trim() !== "",
    );
    const tagNames = parseTagsField(data.get("tags"));
    const prepTime = parsePrepTime(Number(data.get("hours")), Number(data.get("minutes")));
    const imgPath = await saveImage(data.get("image"));

    db.transaction((tx) => {
        tx.update(recipes)
            .set({
                name: data.get("name") as string,
                description: (data.get("description") as string) || null,
                prepTime: prepTime,
                image: imgPath,
                portions: Number(data.get("portions")),
                sourceUrl: parseSourceUrlField(data.get("sourceUrl")),
                needsReview: false,
            })
            .where(eq(recipes.id, recipeId))
            .run();

        tx.delete(ingredients).where(eq(ingredients.recipeId, recipeId)).run();
        tx.delete(steps).where(eq(steps.recipeId, recipeId)).run();

        tx.insert(ingredients)
            .values(
                ing.map((i) => ({
                    recipeId: recipeId,
                    name: i.name as string,
                    note: (i.note as string) || null,
                    amount: (i.amount as number) || null,
                    amountMax: normalizeAmountMax(i.amount as number, i.amountMax as number),
                    unit: i.unit as string,
                })),
            )
            .run();

        tx.insert(steps)
            .values(
                stp.map((s, idx) => ({
                    recipeId: recipeId,
                    stepOrder: idx,
                    content: s.content,
                })),
            )
            .run();

        setRecipeTags(tx, recipeId, tagNames);
        deleteUnusedTags(tx);
    });

    redirect(`/recipes/${recipeId}`);
}
