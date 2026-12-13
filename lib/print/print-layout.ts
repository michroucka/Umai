// The ingredient column beside the steps holds about this many rows on the first A4 page. A longer list goes
// above the steps in two columns, so it stays on the first page.
const MAX_INGREDIENTS_BESIDE_STEPS = 10;

export function usesWideIngredientList(ingredientCount: number): boolean {
    return ingredientCount > MAX_INGREDIENTS_BESIDE_STEPS;
}

/** Column by column, like CSS columns: the first column takes the extra item. */
export function splitIntoTwoColumns<T>(items: T[]): [T[], T[]] {
    const firstColumnLength = Math.ceil(items.length / 2);
    return [items.slice(0, firstColumnLength), items.slice(firstColumnLength)];
}
