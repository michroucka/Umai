/** The PDF's file name and the print page's title, which browsers use when saving as PDF. */
export function printTitle(recipeName: string): string {
    return `${recipeName} – Umai`;
}
