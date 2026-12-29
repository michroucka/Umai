import { db } from "@/db";
import { recipes } from "@/db/schema";
import { RecipeList } from "@/components/recipes/recipe-list";
import { requireDevice } from "@/lib/auth/session";
import { PageTransition } from "@/components/layout/page-transition";
import { HomeTopBar } from "@/components/layout/home-header";
import {
    RECENT_COOK_DAYS,
    getLastCookedAtByRecipe,
    listRecentCooks,
    listRecipeIdsCookedSince,
} from "@/lib/recipes/cooks";
import { formatCookedDay, startOfPragueDayDaysAgo } from "@/lib/recipes/last-cooked";
import { getTagsByRecipe, listTagNames } from "@/lib/recipes/tags";
import { sortRecipesByName } from "@/lib/recipes/sort-recipes";
import { getIngredientNamesByRecipe } from "@/lib/recipes/ingredient-names";

export const dynamic = "force-dynamic";

export default async function Home() {
    // The proxy only checks that a cookie exists; a revoked device still has one.
    const device = await requireDevice();
    const [
        allRecipes,
        tagsByRecipe,
        ingredientNamesByRecipe,
        tagNames,
        recentCooks,
        cookedThisWeekIds,
        lastCookedAtById,
    ] = await Promise.all([
        db.select().from(recipes),
        getTagsByRecipe(),
        getIngredientNamesByRecipe(),
        listTagNames(),
        listRecentCooks(),
        listRecipeIdsCookedSince(startOfPragueDayDaysAgo(new Date(), RECENT_COOK_DAYS - 1)),
        getLastCookedAtByRecipe(),
    ]);
    const now = new Date();
    // Labelled here, so the server and the browser never disagree about "dnes" around midnight.
    const recentCookDays = recentCooks.map((cook) => ({
        recipeId: cook.recipeId,
        day: formatCookedDay(cook.lastCookedAt, now),
    }));
    const recipesWithTags = sortRecipesByName(allRecipes).map((recipe) => ({
        ...recipe,
        tags: tagsByRecipe.get(recipe.id) ?? [],
        ingredientNames: ingredientNamesByRecipe.get(recipe.id) ?? [],
    }));

    return (
        <PageTransition>
            <div className="mx-auto w-full max-w-300">
                <HomeTopBar />
                <RecipeList
                    recipes={recipesWithTags}
                    tags={tagNames}
                    recentCookDays={recentCookDays}
                    cookedThisWeekIds={cookedThisWeekIds}
                    initialSort={device.homeSort}
                    lastCookedAtById={lastCookedAtById}
                />
            </div>
        </PageTransition>
    );
}
