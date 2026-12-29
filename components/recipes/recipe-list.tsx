"use client";

import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RecipeCard } from "@/components/recipes/recipe-card";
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
            {/* From lg the button sits beside the search and the chips go below both; on phones it follows the chips. */}
            <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-x-4 lg:items-stretch">
                <label className="flex items-center gap-2.5 bg-slate rounded-2xl px-3.5 min-h-13 border border-transparent transition-colors duration-200 focus-within:border-nori-light">
                    <IconSearch size={22} aria-hidden />
                    <input
                        className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-rice-dim"
                        type="search"
                        placeholder="Recept nebo surovina…"
                        aria-label="Hledat"
                        value={nameFilter}
                        onChange={(e) => {
                            setNameFilter(e.target.value);
                            writeNameFilter(e.target.value);
                        }}
                    />
                </label>
                {(tags.length > 0 || hasFavorites || favoritesOnly) && (
                    <div className="lg:col-span-2">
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
                    className="mt-4.5 lg:mt-0 lg:col-start-2 lg:row-start-1"
                />
            </div>
            {recentlyCookedRecipes.length > 0 && <RecentlyCooked cooks={recentlyCookedRecipes} />}
            {recipes.length > 0 && (
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 mt-7 mb-3">
                    <h2 className="font-bold tracking-tight text-[1.35rem]">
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
                        <p className="text-rice-dim">{filteredRecipes.length}</p>
                    </div>
                </div>
            )}
            {filteredRecipes.length ? (
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 md:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] md:gap-x-5 md:gap-y-7">
                    {filteredRecipes.map((recipe, index) => (
                        <RecipeCard key={recipe.id} recipe={recipe} index={index} />
                    ))}
                </div>
            ) : (
                <div className="text-center py-14 px-3 text-rice-dim">
                    <h3 className="font-bold tracking-tight text-[1.35rem] text-rice mb-1.5">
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
