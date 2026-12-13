import { useEffect, useState } from "react";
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
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { deleteRecipe } from "@/lib/actions/delete-recipe";
import Link from "next/link";
import { IconTrash } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { RecipeHero } from "@/components/recipes/recipe-hero";
import { RecipeHeading } from "@/components/recipes/recipe-heading";
import { RecipePortions } from "@/components/recipes/recipe-portions";
import { PrepChecks, RecipeIngredientList } from "@/components/recipes/recipe-ingredient-list";
import { RecipeStepList } from "@/components/recipes/recipe-step-list";
import { RecipeCookBar } from "@/components/recipes/recipe-cook-bar";
import { ShoppingButton } from "@/components/recipes/shopping-button";
import { buildRecipeShareText } from "@/lib/recipes/recipe-share-text";
import { shareOrCopyText, type ShareOutcome } from "@/lib/recipes/share-or-copy";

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
        <motion.div
            className={cn(
                "flex flex-col md:max-w-[760px] md:mx-auto md:pt-6",
                "lg:grid lg:max-w-[1160px] lg:grid-cols-[300px_1fr] lg:gap-10 xl:grid-cols-[minmax(340px,400px)_1fr] xl:gap-14 lg:pt-7 lg:-mb-14",
            )}
        >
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
                    "pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-50 mx-auto w-fit rounded-full bg-slate px-4 py-2 text-sm text-rice shadow-lg transition-opacity duration-200",
                    shareStatus ? "opacity-100" : "opacity-0",
                )}
            >
                {shareStatus}
            </p>

            {/* Below lg both columns dissolve with `contents`, and `order` interleaves their parts into one column:
                photo, title, portions with ingredients, steps, Vařit (the bar orders itself last). */}
            {/* The scroll area clips the photo glow, so it reaches 1.5rem past the column on top and sides and the padding gives it room. */}
            <div className="contents lg:-mx-6 lg:-mt-6 lg:block lg:sticky lg:top-[calc(var(--status-bar-strip)+0.25rem)] lg:self-start lg:max-h-[calc(100dvh-var(--status-bar-strip)-2rem)] lg:overflow-y-auto lg:px-6 lg:pt-6 lg:pb-6 lg:[scrollbar-width:thin]">
                <RecipeHero
                    image={recipe.image}
                    id={recipe.id}
                    favorite={recipe.favorite}
                    printHref={`/recipes/${recipe.id}/print?portions=${portions}`}
                    onShare={() => void shareRecipe()}
                    onDelete={() => setDeleteOpen(true)}
                />
                <div className="order-2">
                    <RecipePortions portions={portions} onChange={onPortionsChange} />
                    <RecipeIngredientList
                        ingredients={recipe.ingredients}
                        portionsFactor={portionsFactor}
                        prepChecks={prepChecks}
                    />
                </div>
            </div>
            <div className="contents lg:flex lg:flex-col lg:min-w-0">
                <div className="order-1 wrap-break-word">
                    <RecipeHeading recipe={recipe} />
                </div>
                <div className="order-3">
                    <RecipeStepList steps={recipe.steps} portionsFactor={portionsFactor} />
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
        </motion.div>
    );
}
