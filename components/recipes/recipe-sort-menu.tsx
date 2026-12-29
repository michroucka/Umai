"use client";

import { IconArrowsSort } from "@tabler/icons-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RECIPE_SORTS, type RecipeSort, isRecipeSort } from "@/lib/recipes/sort-recipes";

const sortLabels: Record<RecipeSort, string> = {
    name: "Podle názvu",
    newest: "Nejnovější",
    cooked: "Naposledy vařené",
};

// Short enough to stay on one line with the list heading on a phone. The narrowest phones show only the icon.
const triggerLabels: Record<RecipeSort, string> = {
    name: "Název",
    newest: "Nejnovější",
    cooked: "Vařené",
};

export function RecipeSortMenu({ sort, onChange }: { sort: RecipeSort; onChange: (sort: RecipeSort) => void }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={`Řazení: ${sortLabels[sort]}`}
                className="inline-flex items-baseline gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-base font-semibold text-muted-foreground transition-colors duration-200 active:bg-field"
            >
                <IconArrowsSort size={16} aria-hidden className="self-center max-[379px]:size-5" />
                <span className="max-[379px]:hidden">{triggerLabels[sort]}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuRadioGroup
                    value={sort}
                    onValueChange={(value) => {
                        if (isRecipeSort(value)) onChange(value);
                    }}
                >
                    {RECIPE_SORTS.map((option) => (
                        <DropdownMenuRadioItem key={option} value={option} className="whitespace-nowrap">
                            {sortLabels[option]}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
