"use client";

import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RecipeCard } from "@/components/recipes/recipe-card";
import { TagFilter } from "@/components/recipes/tag-filter";
import { RecipeWithTags } from "@/lib/types";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { filterRecipes } from "@/lib/recipes/filter-recipes";
import { tagKey } from "@/lib/recipes/tag-names";
import { rememberHomeListSearch } from "@/components/recipes/home-list-href";

export function RecipeList({ recipes, tags }: { recipes: RecipeWithTags[]; tags: string[] }) {
    const [nameFilter, setNameFilter] = useState<string>("");
    const searchParams = useSearchParams();
    const search = searchParams.toString();

    useEffect(() => {
        rememberHomeListSearch(search ? `?${search}` : "");
    }, [search]);

    const selectedTags = knownTags(searchParams.getAll("tag"), tags);
    const filteredRecipes = filterRecipes(recipes, { query: nameFilter, tags: selectedTags });
    const isFiltering = nameFilter.trim() !== "" || selectedTags.length > 0;

    return (
        <>
            <label className="flex items-center gap-2.5 bg-slate rounded-2xl px-3.5 min-h-13 border border-transparent transition-colors duration-200 focus-within:border-nori-light">
                <IconSearch size={22} aria-hidden />
                <input
                    className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-rice-dim"
                    type="search"
                    placeholder="Hledat recept…"
                    aria-label="Hledat"
                    value={nameFilter}
                    onChange={(e) => setNameFilter(e.target.value)}
                />
            </label>
            {tags.length > 0 && <TagFilter tags={tags} selected={selectedTags} onChange={writeSelectedTags} />}
            {recipes.length > 0 && (
                <div className="flex items-baseline justify-between mt-7 mb-3">
                    <h2 className="font-serif text-[1.5625rem]">{isFiltering ? "Výsledky" : "Všechny recepty"}</h2>
                    <p className="text-rice-dim">{filteredRecipes.length}</p>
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
                    <h3 className="font-serif text-[1.5625rem] text-rice mb-1.5">
                        {isFiltering ? "Nic takového" : "Zatím žádné recepty"}
                    </h3>
                    <p>{isFiltering ? "Zkus jiný název nebo štítek." : "Zkus nějaký vytvořit."}</p>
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

function writeSelectedTags(selected: string[]) {
    const params = new URLSearchParams(window.location.search);
    params.delete("tag");
    for (const name of selected) params.append("tag", name);
    window.history.replaceState(null, "", params.size > 0 ? `?${params}` : window.location.pathname);
}
