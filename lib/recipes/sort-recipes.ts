const czechCollator = new Intl.Collator("cs");

export function sortRecipesByName<T extends { name: string }>(recipes: T[]) {
    return [...recipes].sort((a, b) => czechCollator.compare(a.name, b.name));
}
