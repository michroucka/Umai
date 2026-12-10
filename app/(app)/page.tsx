import { db } from "@/db";
import { recipes } from "@/db/schema";
import { RecipeList } from "@/components/recipes/recipe-list";
import Image from "next/image";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import Link from "next/link";
import { requireDevice } from "@/lib/auth/session";
import { PageTransition } from "@/components/layout/page-transition";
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
            <div className="lg:max-w-280 lg:mx-auto">
                <header className="flex items-center justify-between pt-5 md:hidden">
                    <Image
                        src="/brand/umai-horizontal.svg"
                        alt="Umai"
                        width={144}
                        height={48}
                        className="w-auto h-7.5"
                    />
                    <Link
                        className="size-11 rounded-full grid place-items-center bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90"
                        aria-label="Nastavení"
                        href="/settings/share"
                        transitionTypes={["nav-forward"]}
                    >
                        <IconAdjustmentsHorizontal size={22} />
                    </Link>
                </header>
                <h1 className="font-serif text-[2.441rem] leading-[1.05] mt-5.5 mb-4.5 md:mt-9 lg:text-5xl">
                    Co dnes uvaříme?
                </h1>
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
