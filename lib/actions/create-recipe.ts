"use server";

import { db } from "@/db";
import { ingredients, recipes, steps } from "@/db/schema";
import { redirect } from "next/navigation";
import { saveImage } from "@/lib/recipes/recipe-utils";
import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { parsePrepTime } from "@/lib/utils";
import { normalizeAmountMax } from "@/lib/recipes/amount-range";
import { requireDevice } from "@/lib/auth/session";
import { parseTagsField } from "@/lib/recipes/tag-names";
import { setRecipeTags } from "@/lib/recipes/tags";
import { parseSourceUrlField } from "@/lib/recipes/source-link";

export async function createRecipe(data: FormData) {
    await requireDevice();
    const ing = (JSON.parse(data.get("ingredients") as string) as RecipeFormValues["ingredients"]).filter(
        (i) => i.name.trim() !== "",
    );
    const stp = (JSON.parse(data.get("steps") as string) as RecipeFormValues["steps"]).filter(
        (s) => s.content.trim() !== "",
    );

    const tagNames = parseTagsField(data.get("tags"));
    const prepTime = parsePrepTime(Number(data.get("hours")), Number(data.get("minutes")));
    const date = new Date().toISOString();
    const imgPath = await saveImage(data.get("image"));

    db.transaction((tx) => {
        const recipe = tx
            .insert(recipes)
            .values({
                name: data.get("name") as string,
                description: (data.get("description") as string) || null,
                date: date,
                prepTime: prepTime,
                image: imgPath,
                portions: Number(data.get("portions")),
                sourceUrl: parseSourceUrlField(data.get("sourceUrl")),
            })
            .returning()
            .get();

        tx.insert(ingredients)
            .values(
                ing.map((i) => ({
                    recipeId: recipe.id,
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
                    recipeId: recipe.id,
                    stepOrder: idx,
                    content: s.content,
                })),
            )
            .run();

        setRecipeTags(tx, recipe.id, tagNames);
    });

    redirect("/");
}
