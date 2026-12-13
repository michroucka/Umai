import { NextResponse, type NextRequest } from "next/server";
import { requireDevice } from "@/lib/auth/session";
import { parsePrintPortions } from "@/lib/recipes/print-portions";
import { loadPrintRecipe } from "@/lib/print/load-print-recipe";
import { printTitle } from "@/lib/print/print-title";
import { renderRecipePdf } from "@/lib/print/recipe-pdf";

// iOS home screen apps ignore window.print(), so the print page shares this PDF there instead.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    await requireDevice();
    const recipe = await loadPrintRecipe((await params).id);
    if (!recipe) return new NextResponse(null, { status: 404 });

    const searchParams = request.nextUrl.searchParams;
    const pdf = await renderRecipePdf(recipe, {
        portions: parsePrintPortions(searchParams.get("portions") ?? undefined, recipe.portions),
        showPhoto: searchParams.get("photo") !== "0",
    });

    return new NextResponse(new Uint8Array(pdf), {
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(`${printTitle(recipe.name)}.pdf`)}`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
