import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { requireDevice } from "@/lib/auth/session";
import { parsePrintPortions } from "@/lib/recipes/print-portions";
import { sourceQrSvg } from "@/lib/print/source-qr";
import { loadPrintRecipe } from "@/lib/print/load-print-recipe";
import { printTitle } from "@/lib/print/print-title";
import { RecipePrintSheet } from "@/components/recipes/recipe-print-sheet";

// The printout keeps the typeface of its PDF copy (lib/print/recipe-pdf.tsx).
const dmSans = DM_Sans({ subsets: ["latin", "latin-ext"] });

type PrintPageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// The title becomes the file name when the page is saved as a PDF.
export async function generateMetadata({ params }: PrintPageProps): Promise<Metadata> {
    await requireDevice();
    const recipe = await loadPrintRecipe((await params).id);
    return { title: recipe ? printTitle(recipe.name) : "Umai" };
}

export default async function PrintRecipePage({ params, searchParams }: PrintPageProps) {
    await requireDevice();
    const recipe = await loadPrintRecipe((await params).id);
    if (!recipe) notFound();

    const portions = parsePrintPortions((await searchParams).portions, recipe.portions);
    const qrSvg = recipe.sourceUrl ? await sourceQrSvg(recipe.sourceUrl) : null;

    return (
        <div className={dmSans.className}>
            <RecipePrintSheet recipe={recipe} portions={portions} qrSvg={qrSvg} />
        </div>
    );
}
