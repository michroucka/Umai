import { useEffect, useRef, useState } from "react";
import { RecipeWithDetails, ShoppingEntry } from "@/lib/types";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { deleteRecipe } from "@/lib/actions/delete-recipe";
import Link from "next/link";
import { IconTrash } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { PageSheet } from "@/components/layout/page-sheet";
import { RecipeHero } from "@/components/recipes/recipe-hero";
import { CookNotes } from "@/components/recipes/cook-notes";
import { RecipeLinks } from "@/components/recipes/recipe-heading";
import { RecipePortions } from "@/components/recipes/recipe-portions";
import { PrepChecks, RecipeIngredientList } from "@/components/recipes/recipe-ingredient-list";
import { RecipeStepList } from "@/components/recipes/recipe-step-list";
import { RecipeCookBar } from "@/components/recipes/recipe-cook-bar";
import { ShoppingButton } from "@/components/recipes/shopping-button";
import { buildRecipeShareText } from "@/lib/recipes/recipe-share-text";
import { shareOrCopyText, type ShareOutcome } from "@/lib/recipes/share-or-copy";

export const detailSheetClass =
    "pt-4.5 lg:grid lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)] lg:items-start lg:gap-x-14";
// The column scrolls on its own when the ingredients are taller than the window. It reaches the sheet's edge, because
// a scroll area would otherwise clip the chopsticks that cross out prepared ingredients.
export const ingredientColumnClass =
    "contents lg:sticky lg:top-(--status-bar-strip) lg:-mt-7 lg:-ml-(--sheet-x) lg:block lg:max-h-[calc(100dvh-var(--status-bar-strip))] lg:overflow-x-hidden lg:overflow-y-auto lg:pt-7 lg:pl-(--sheet-x) lg:[scrollbar-width:thin]";

const SHARE_STATUS_MS = 2500;

const shareStatusMessages: Partial<Record<ShareOutcome, string>> = {
    copied: "Zkopírováno",
    failed: "Text se nepodařilo zkopírovat",
};

export function RecipeDetail({
    recipe,
    portions,
    portionsFactor,
    onPortionsChange,
    prepChecks,
    onCook,
    shoppingEntry,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    portionsFactor: number;
    onPortionsChange: (portions: number) => void;
    prepChecks: PrepChecks;
    onCook: () => void;
    shoppingEntry: ShoppingEntry | null;
}) {
    const [deleteOpen, setDeleteOpen] = useState<boolean>(false);
    const sheetTopRef = useRef<HTMLSpanElement>(null);
    const [shareStatus, setShareStatus] = useState<string | null>(null);

    useEffect(() => {
        if (!shareStatus) return;
        const timeout = setTimeout(() => setShareStatus(null), SHARE_STATUS_MS);
        return () => clearTimeout(timeout);
    }, [shareStatus]);

    async function shareRecipe() {
        const outcome = await shareOrCopyText(buildRecipeShareText(recipe, portions));
        setShareStatus(shareStatusMessages[outcome] ?? null);
    }

    return (
        <div className="flex flex-1 flex-col">
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent showCloseButton={false}>
                    <DialogHeader>
                        <DialogTitle>Smazat recept</DialogTitle>
                        <DialogDescription>
                            Opravdu chcete smazat recept &quot;{recipe.name}&quot;? Tato akce je nevratná.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="secondary">Zrušit</Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                void deleteRecipe(recipe.id);
                                setDeleteOpen(false);
                            }}
                            asChild
                        >
                            <Link href="/">
                                <IconTrash /> Smazat
                            </Link>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* aria-live without role="status": the portion stepper already owns that role on this page. */}
            <p
                aria-live="polite"
                className={cn(
                    "pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-50 mx-auto w-fit rounded-full bg-nori px-5 py-2.5 font-bold text-rice transition-opacity duration-200",
                    shareStatus ? "opacity-100" : "opacity-0",
                )}
            >
                {shareStatus}
            </p>

            <RecipeHero
                recipe={recipe}
                sheetTopRef={sheetTopRef}
                printHref={`/recipes/${recipe.id}/print?portions=${portions}`}
                onShare={() => void shareRecipe()}
                onDelete={() => setDeleteOpen(true)}
            />

            <PageSheet className={detailSheetClass}>
                <span ref={sheetTopRef} className="absolute top-0" />
                {/* Below lg the columns dissolve with `contents` and `order` puts the bar with "Vařit" last. */}
                <div className={ingredientColumnClass}>
                    <div>
                        <RecipePortions portions={portions} onChange={onPortionsChange} />
                        <RecipeIngredientList
                            ingredients={recipe.ingredients}
                            portionsFactor={portionsFactor}
                            prepChecks={prepChecks}
                        />
                    </div>
                    <RecipeCookBar
                        onCook={onCook}
                        shopping={
                            <ShoppingButton
                                recipeId={recipe.id}
                                portions={portions}
                                ingredientIds={recipe.ingredients.map((ingredient) => ingredient.id)}
                                preparedIds={prepChecks.checkedIds}
                                shoppingEntry={shoppingEntry}
                            />
                        }
                    />
                </div>
                <div className="min-w-0">
                    <RecipeStepList steps={recipe.steps} portionsFactor={portionsFactor} />
                    <CookNotes notes={recipe.cookNotes} />
                    <RecipeLinks recipe={recipe} />
                </div>
            </PageSheet>
        </div>
    );
}
