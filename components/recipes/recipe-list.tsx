"use client";

import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HomeTitle, homeToolsClass } from "@/components/layout/home-header";
import { RecipeCard, recipeGridClass } from "@/components/recipes/recipe-card";
import { RecentlyCooked, type RecentCookDay } from "@/components/recipes/recently-cooked";
import { TagFilter } from "@/components/recipes/tag-filter";
import { WhatToCook } from "@/components/recipes/what-to-cook";
import { RecipeWithTags } from "@/lib/types";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { filterRecipes } from "@/lib/recipes/filter-recipes";
import { tagKey } from "@/lib/recipes/tag-names";
import { rememberHomeListSearch } from "@/components/recipes/home-list-href";
import { RecipeSortMenu } from "@/components/recipes/recipe-sort-menu";
import { type RecipeSort, sortRecipes } from "@/lib/recipes/sort-recipes";
import { saveHomeSort } from "@/lib/actions/save-home-sort";

export function RecipeList({
    recipes,
    tags,
    recentCookDays,
    cookedThisWeekIds,
    initialSort = "name",
    lastCookedAtById = {},
}: {
    /** Sorted by name; the other sorts are applied here so switching needs no round trip. */
    recipes: RecipeWithTags[];
    tags: string[];
    recentCookDays: RecentCookDay[];
    cookedThisWeekIds: number[];
    initialSort?: RecipeSort;
    lastCookedAtById?: Record<number, string>;
}) {
    const searchParams = useSearchParams();
    const search = searchParams.toString();
    const urlQuery = searchParams.get("q") ?? "";
    // The input keeps its own state so typing never waits for the URL; the URL only feeds it when it changes elsewhere.
    const [nameFilter, setNameFilter] = useState(urlQuery);
    const [syncedUrlQuery, setSyncedUrlQuery] = useState(urlQuery);
    const [sort, setSort] = useState(initialSort);
    if (urlQuery !== syncedUrlQuery) {
        setSyncedUrlQuery(urlQuery);
        setNameFilter(urlQuery);
    }

    useEffect(() => {
        rememberHomeListSearch(search ? `?${search}` : "");
    }, [search]);

    const selectedTags = knownTags(searchParams.getAll("tag"), tags);
    const favoritesOnly = searchParams.get("fav") === "1";
    const filteredRecipes = sortRecipes(
        filterRecipes(recipes, { query: nameFilter, tags: selectedTags, favoritesOnly }),
        sort,
        lastCookedAtById,
    );
    const isFiltering = nameFilter.trim() !== "" || selectedTags.length > 0 || favoritesOnly;
    const recentlyCookedRecipes = isFiltering ? [] : recentRecipesInOrder(recipes, recentCookDays);
    const hasFavorites = recipes.some((recipe) => recipe.favorite);

    return (
        <>
            <div className={homeToolsClass}>
                <HomeTitle />
                <label className="flex h-13.5 items-center gap-3 rounded-full border-2 border-transparent bg-field px-4.5 transition-colors duration-200 focus-within:border-leaf">
                    <IconSearch size={22} aria-hidden className="shrink-0" />
                    <input
                        className="min-w-0 flex-1 bg-transparent text-[1.05rem] outline-none placeholder:text-muted-foreground"
                        type="search"
                        placeholder="Recept nebo surovina"
                        aria-label="Hledat"
                        value={nameFilter}
                        onChange={(e) => {
                            setNameFilter(e.target.value);
                            writeNameFilter(e.target.value);
                        }}
                    />
                </label>
                {(tags.length > 0 || hasFavorites || favoritesOnly) && (
                    <div className="min-w-0 md:order-last md:col-span-full md:mt-2">
                        <TagFilter
                            tags={tags}
                            selected={selectedTags}
                            onChange={writeSelectedTags}
                            favoritesOnly={favoritesOnly}
                            onFavoritesChange={writeFavoritesOnly}
                        />
                    </div>
                )}
                <WhatToCook
                    recipes={filteredRecipes}
                    recentlyCookedIds={cookedThisWeekIds}
                    isFiltering={isFiltering}
                    className="mt-1.5 md:mt-0"
                />
            </div>
            {recentlyCookedRecipes.length > 0 && <RecentlyCooked cooks={recentlyCookedRecipes} />}
            {recipes.length > 0 && (
                <div className="flex items-baseline justify-between gap-x-2 mt-7 mb-2.5">
                    <h2 className="text-[1.55rem] leading-tight font-extrabold">
                        {isFiltering ? "Výsledky" : "Všechny recepty"}
                    </h2>
                    <div className="flex items-baseline gap-1">
                        <RecipeSortMenu
                            sort={sort}
                            onChange={(nextSort) => {
                                setSort(nextSort);
                                // The list is already re-sorted; a failed save only means the next visit starts by name.
                                saveHomeSort(nextSort).catch(() => {});
                            }}
                        />
                        <p className="text-muted-foreground">{filteredRecipes.length}</p>
                    </div>
                </div>
            )}
            {filteredRecipes.length ? (
                <div className={recipeGridClass}>
                    {filteredRecipes.map((recipe, index) => (
                        <RecipeCard key={recipe.id} recipe={recipe} index={index} />
                    ))}
                </div>
            ) : (
                <div className="text-center py-14 px-3 text-muted-foreground">
                    <h3 className="mb-2 font-display text-[1.6rem] leading-[1.2] text-foreground">
                        {isFiltering ? "Nic takového" : "Zatím žádné recepty"}
                    </h3>
                    <p>{isFiltering ? "Zkus jiný název, surovinu nebo štítek." : "Zkus nějaký vytvořit."}</p>
                    {isFiltering ? null : (
                        <Button asChild className="mt-4">
                            <Link href="/recipes/new">
                                <IconPlus data-icon="inline-start" />
                                Vytvořit recept
                            </Link>
                        </Button>
                    )}
                </div>
            )}
        </>
    );
}

// Keeps the URL tags that still exist, in their stored spelling, so a stale or retyped link cannot hide every recipe.
function knownTags(urlTags: string[], tags: string[]) {
    const tagsByKey = new Map(tags.map((name) => [tagKey(name), name]));
    const known = urlTags.map((name) => tagsByKey.get(tagKey(name))).filter((name) => name !== undefined);
    return [...new Set(known)];
}

function recentRecipesInOrder(recipes: RecipeWithTags[], cookDays: RecentCookDay[]) {
    const recipesById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
    return cookDays.flatMap(({ recipeId, day }) => {
        const recipe = recipesById.get(recipeId);
        return recipe ? [{ recipe, day }] : [];
    });
}

// Each writer reads the URL itself, so "Vše" can call both without the second overwriting the first.
function writeSelectedTags(selected: string[]) {
    const params = new URLSearchParams(window.location.search);
    params.delete("tag");
    for (const name of selected) params.append("tag", name);
    replaceSearchParams(params);
}

function writeFavoritesOnly(favoritesOnly: boolean) {
    const params = new URLSearchParams(window.location.search);
    if (favoritesOnly) params.set("fav", "1");
    else params.delete("fav");
    replaceSearchParams(params);
}

function writeNameFilter(query: string) {
    const params = new URLSearchParams(window.location.search);
    if (query !== "") params.set("q", query);
    else params.delete("q");
    replaceSearchParams(params);
}

function replaceSearchParams(params: URLSearchParams) {
    window.history.replaceState(null, "", params.size > 0 ? `?${params}` : window.location.pathname);
}
