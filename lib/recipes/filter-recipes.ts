import type { RecipeWithTags } from "@/lib/types";
import { tagKey } from "@/lib/recipes/tag-names";
import { removeDiacritics } from "@/lib/utils";

function searchableText(text: string) {
    return removeDiacritics(text.toLowerCase());
}

function matchesQuery(recipe: RecipeWithTags, queryWords: string[]) {
    const fields = [recipe.name, ...recipe.ingredientNames].map(searchableText);
    return queryWords.every((word) => fields.some((field) => field.includes(word)));
}

export function filterRecipes(
    recipes: RecipeWithTags[],
    { query, tags, favoritesOnly }: { query: string; tags: string[]; favoritesOnly: boolean },
) {
    const queryWords = searchableText(query).split(/\s+/).filter(Boolean);
    const requiredTagKeys = tags.map(tagKey);

    return recipes.filter((recipe) => {
        if (favoritesOnly && !recipe.favorite) return false;
        if (!matchesQuery(recipe, queryWords)) return false;
        const recipeTagKeys = new Set(recipe.tags.map(tagKey));
        return requiredTagKeys.every((key) => recipeTagKeys.has(key));
    });
}
