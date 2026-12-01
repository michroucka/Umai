"use client";

import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { RecipeCard } from "@/components/recipes/recipe-card";
import { Recipe } from "@/lib/types";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { removeDiacritics } from "@/lib/utils";

export function RecipeList({ recipes }: { recipes: Recipe[] }) {
    const [nameFilter, setNameFilter] = useState<string>("");

    const searchQuery = removeDiacritics(nameFilter.trim().toLowerCase());
    const filteredRecipes = recipes.filter((recipe) =>
        removeDiacritics(recipe.name.toLowerCase()).includes(searchQuery),
    );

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
            {recipes.length > 0 && (
                <div className="flex items-baseline justify-between mt-7 mb-3">
                    <h2 className="font-serif text-[1.5625rem]">{searchQuery ? "Výsledky" : "Všechny recepty"}</h2>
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
                        {searchQuery ? "Nic takového" : "Zatím žádné recepty"}
                    </h3>
                    <p>{searchQuery ? "Zkus jiný název." : "Zkus nějaký vytvořit."}</p>
                    {searchQuery ? null : (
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
