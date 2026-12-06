import type { RecipeWithTags } from "@/lib/types";
import { tagKey } from "@/lib/recipes/tag-names";
import { removeDiacritics } from "@/lib/utils";

export function filterRecipes(recipes: RecipeWithTags[], { query, tags }: { query: string; tags: string[] }) {
    const searchQuery = removeDiacritics(query.trim().toLowerCase());
    const requiredTagKeys = tags.map(tagKey);

    return recipes.filter((recipe) => {
        if (!removeDiacritics(recipe.name.toLowerCase()).includes(searchQuery)) return false;
        const recipeTagKeys = new Set(recipe.tags.map(tagKey));
        return requiredTagKeys.every((key) => recipeTagKeys.has(key));
    });
}
