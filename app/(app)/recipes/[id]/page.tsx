import { db } from "@/db";
import { eq } from "drizzle-orm";
import { recipes } from "@/db/schema";
import { getRecipeDetails } from "@/lib/actions/get-recipe-details";
import { Recipe } from "@/components/recipes/recipe";
import { PageTransition } from "@/components/layout/page-transition";
import { notFound } from "next/navigation";
import { requireDevice } from "@/lib/auth/session";
import { MarkReviewed } from "@/components/recipes/mark-reviewed";
import { getShoppingEntry } from "@/lib/shopping/shopping-store";

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
    await requireDevice();
    const { id } = await params;
    const recipe = await db.query.recipes.findFirst({
        where: eq(recipes.id, Number(id)),
    });
    const [details, shoppingEntry] = recipe
        ? await Promise.all([getRecipeDetails(recipe.id), getShoppingEntry(recipe.id)])
        : [null, null];
    const data = recipe && details ? { ...recipe, ...details } : null;

    if (!data) notFound();

    return (
        <PageTransition>
            <MarkReviewed recipeId={data.id} needsReview={data.needsReview} />
            <Recipe recipe={data} shoppingEntry={shoppingEntry} />
        </PageTransition>
    );
}
