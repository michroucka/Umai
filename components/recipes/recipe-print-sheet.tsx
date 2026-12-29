"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconChevronLeft, IconPrinter } from "@tabler/icons-react";
import type { RecipeWithDetails } from "@/lib/types";
import { scaledQuantity } from "@/lib/recipes/ingredient-quantity";
import { formatPortions, scaledPlainText } from "@/lib/recipes/recipe-share-text";
import { describeSourceLink, shortSourceUrl } from "@/lib/recipes/source-link";
import { formatPragueDate } from "@/lib/recipes/last-cooked";
import { formatPrepTime, cn } from "@/lib/utils";
import { fetchPdfFile, isHomeScreenApp, printPdfUrl, sharePdfFile } from "@/lib/print/share-pdf";
import { printTitle } from "@/lib/print/print-title";
import { usesWideIngredientList } from "@/lib/print/print-layout";

const PRINT_PAGE_CSS = `
@page { size: A4; margin: 12mm 14mm; }
@media print { html, body { background: #fff !important; } }
`;

async function waitForFontsAndImages() {
    await document.fonts.ready;
    const pendingImages = Array.from(document.images).filter((image) => !image.complete);
    await Promise.all(
        pendingImages.map(
            (image) =>
                new Promise((resolve) => {
                    image.addEventListener("load", resolve, { once: true });
                    image.addEventListener("error", resolve, { once: true });
                }),
        ),
    );
}

const neverChanges = () => () => {};

function useIsHomeScreenApp(): boolean {
    return useSyncExternalStore(neverChanges, isHomeScreenApp, () => false);
}

/**
 * iOS home screen apps ignore window.print(), so there the button shares a PDF of the sheet instead (the share
 * sheet offers Print). The PDF is fetched ahead: iOS refuses navigator.share() once the tap is a few seconds old.
 */
function usePrintAction(recipe: RecipeWithDetails, portions: number, showPhoto: boolean) {
    const homeScreenApp = useIsHomeScreenApp();
    const [printError, setPrintError] = useState<string | null>(null);
    const pdfFile = useRef<Promise<File> | null>(null);
    const hasPrintedOnOpen = useRef(false);

    useEffect(() => {
        if (!homeScreenApp) return;
        const file = fetchPdfFile(printPdfUrl(recipe.id, portions, showPhoto), `${printTitle(recipe.name)}.pdf`);
        file.catch(() => {});
        pdfFile.current = file;
    }, [homeScreenApp, recipe.id, recipe.name, portions, showPhoto]);

    useEffect(() => {
        if (isHomeScreenApp() || hasPrintedOnOpen.current) return;
        hasPrintedOnOpen.current = true;
        void waitForFontsAndImages().then(() => window.print());
    }, []);

    async function print() {
        setPrintError(null);
        if (!homeScreenApp || !pdfFile.current) {
            window.print();
            return;
        }
        const outcome = await sharePdfFile(pdfFile.current);
        if (outcome === "failed") setPrintError("PDF se nepodařilo otevřít. Zkuste to znovu.");
    }

    return { print, printError };
}

export function RecipePrintSheet({
    recipe,
    portions,
    qrSvg,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    qrSvg: string | null;
}) {
    const [showPhoto, setShowPhoto] = useState(true);
    const { print, printError } = usePrintAction(recipe, portions, showPhoto);
    const portionsFactor = portions / recipe.portions;
    const source = describeSourceLink(recipe.sourceUrl);
    const meta = [formatPortions(portions), recipe.prepTime ? formatPrepTime(recipe.prepTime) : null].filter(Boolean);
    const hasPhoto = Boolean(recipe.image) && showPhoto;
    const wideIngredientList = usesWideIngredientList(recipe.ingredients.length);

    return (
        <div className="min-h-dvh px-4 pb-10 print:min-h-0 print:p-0">
            <style>{PRINT_PAGE_CSS}</style>

            <div className="mx-auto flex max-w-[210mm] flex-wrap items-center gap-3 py-4 print:hidden">
                <Link
                    href={`/recipes/${recipe.id}`}
                    className="inline-flex min-h-11 items-center gap-1 rounded-full bg-slate pl-2.5 pr-4 text-rice"
                >
                    <IconChevronLeft size={20} />
                    Zpět na recept
                </Link>
                <div className="flex-1" />
                {recipe.image && (
                    <label className="inline-flex min-h-11 items-center gap-2 px-2 text-rice">
                        <input
                            type="checkbox"
                            checked={!showPhoto}
                            onChange={(event) => setShowPhoto(!event.target.checked)}
                            className="size-4.5 accent-nori-light"
                        />
                        Bez fotky
                    </label>
                )}
                <button
                    type="button"
                    onClick={() => void print()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-yuzu px-4 font-semibold text-ink"
                >
                    <IconPrinter size={20} />
                    Vytisknout
                </button>
                {printError && (
                    <p role="alert" className="w-full text-right text-sm text-danger">
                        {printError}
                    </p>
                )}
            </div>

            <article className="mx-auto max-w-[210mm] rounded-md bg-white px-6 py-8 text-[#1e211f] shadow-2xl [print-color-adjust:exact] sm:px-[14mm] sm:py-[12mm] print:max-w-none print:rounded-none print:p-0 print:shadow-none">
                <header className="flex items-start gap-[8mm]">
                    <div className="min-w-0 flex-1">
                        <h1 className="font-display text-[24pt] leading-[1.15] text-balance">{recipe.name}</h1>
                        <p className="mt-[3mm] text-[10.5pt] font-semibold text-[#2f4a3a]">{meta.join(" · ")}</p>
                        {recipe.tags.length > 0 && (
                            <p className="mt-[1.5mm] text-[9pt] text-[#6b6f6a]">{recipe.tags.join(" · ")}</p>
                        )}
                    </div>
                    {hasPhoto && (
                        // eslint-disable-next-line @next/next/no-img-element -- uploads sit behind requireDevice(), so the /_next/image optimizer cannot fetch them
                        <img
                            src={recipe.image!}
                            alt=""
                            className="size-24 shrink-0 rounded-[3mm] object-cover sm:size-[38mm] print:size-[38mm]"
                        />
                    )}
                </header>

                <div className="mt-[6mm] h-[0.6mm] w-[18mm] rounded-full bg-[#e8b931]" />

                <div
                    className={cn(
                        "mt-[6mm] grid gap-[9mm]",
                        recipe.ingredients.length > 0 &&
                            !wideIngredientList &&
                            "sm:grid-cols-[minmax(0,62mm)_minmax(0,1fr)] print:grid-cols-[minmax(0,62mm)_minmax(0,1fr)]",
                    )}
                >
                    {recipe.ingredients.length > 0 && (
                        <section>
                            <h2 className="mb-[2.5mm] font-bold text-[13pt]">Suroviny</h2>
                            <ul
                                className={cn(
                                    "text-[9.5pt] leading-snug",
                                    wideIngredientList && "gap-x-[9mm] sm:columns-2 print:columns-2",
                                )}
                            >
                                {recipe.ingredients.map((ingredient) => (
                                    <li
                                        key={ingredient.id}
                                        className="flex break-inside-avoid gap-[2.5mm] border-b border-[#e6e2d8] py-[1.2mm] last:border-b-0"
                                    >
                                        <span
                                            aria-hidden
                                            className="mt-[0.4mm] size-[3.6mm] shrink-0 rounded-full border-[0.35mm] border-[#9a9d97]"
                                        />
                                        <span className="min-w-0">
                                            <span className="font-bold">
                                                {scaledQuantity(ingredient, portionsFactor)}
                                            </span>{" "}
                                            {ingredient.name}
                                            {ingredient.note && (
                                                <span className="block text-[8pt] text-[#6b6f6a]">
                                                    {scaledPlainText(ingredient.note, portionsFactor)}
                                                </span>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {recipe.steps.length > 0 && (
                        <section>
                            <h2 className="mb-[2.5mm] font-bold text-[13pt]">Postup</h2>
                            <ol className="grid gap-[3.5mm] text-[10.5pt] leading-[1.55]">
                                {recipe.steps.map((step, index) => (
                                    <li key={step.id} className="grid break-inside-avoid grid-cols-[7mm_1fr]">
                                        <span
                                            aria-hidden
                                            className="font-display text-[12.5pt] leading-[1.3] text-[#2f4a3a]"
                                        >
                                            {index + 1}
                                        </span>
                                        <span className="whitespace-pre-wrap">
                                            {scaledPlainText(step.content, portionsFactor).trim()}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    )}
                </div>

                {recipe.cookNotes.length > 0 && (
                    <section className="mt-[7mm] break-inside-avoid border-t border-[#e6e2d8] pt-[4mm]">
                        <h2 className="mb-[1.5mm] font-bold text-[11pt]">Poznámky na příště</h2>
                        <ul className="grid gap-[1.5mm] text-[8.5pt] leading-snug">
                            {recipe.cookNotes.map((note) => (
                                <li key={note.cookId}>
                                    <span className="text-[#6b6f6a]">{formatPragueDate(note.cookedAt)}: </span>
                                    <span className="whitespace-pre-line">{note.note}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <footer className="mt-[9mm] flex break-inside-avoid items-end justify-between gap-[6mm] border-t border-[#e6e2d8] pt-[4mm]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; the optimizer would only rasterize it */}
                    <img src="/brand/umai-horizontal-on-light.svg" alt="Umai" className="h-[7mm] w-auto" />
                    {source && qrSvg && (
                        <div className="flex items-end gap-[3mm] text-right">
                            <div className="text-[8pt] leading-snug text-[#6b6f6a]">
                                <p className="font-semibold text-[#1e211f]">Zdroj: {source.label}</p>
                                <p className="break-all">{shortSourceUrl(source.href)}</p>
                            </div>
                            <div
                                aria-label={`QR kód odkazu na zdroj ${source.label}`}
                                role="img"
                                className="size-[22mm] shrink-0 [&>svg]:size-full"
                                dangerouslySetInnerHTML={{ __html: qrSvg }}
                            />
                        </div>
                    )}
                </footer>
            </article>
        </div>
    );
}
