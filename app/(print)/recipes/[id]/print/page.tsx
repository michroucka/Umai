import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { requireDevice } from "@/lib/auth/session";
import { getRecipeDetails } from "@/lib/actions/get-recipe-details";
import { parsePrintPortions } from "@/lib/recipes/print-portions";
import { sourceQrSvg } from "@/lib/recipes/source-qr";
import { RecipePrintSheet } from "@/components/recipes/recipe-print-sheet";

type PrintPageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function findRecipe(id: string) {
    return db.query.recipes.findFirst({ where: eq(recipes.id, Number(id)) });
}

// The title becomes the file name when the page is saved as a PDF.
export async function generateMetadata({ params }: PrintPageProps): Promise<Metadata> {
    await requireDevice();
    const recipe = await findRecipe((await params).id);
    return { title: recipe ? `${recipe.name} – Umai` : "Umai" };
}

export default async function PrintRecipePage({ params, searchParams }: PrintPageProps) {
    await requireDevice();
    const recipe = await findRecipe((await params).id);
    if (!recipe) notFound();

    const details = await getRecipeDetails(recipe.id);
    const portions = parsePrintPortions((await searchParams).portions, recipe.portions);
    const qrSvg = recipe.sourceUrl ? await sourceQrSvg(recipe.sourceUrl) : null;

    return <RecipePrintSheet recipe={{ ...recipe, ...details }} portions={portions} qrSvg={qrSvg} />;
}
