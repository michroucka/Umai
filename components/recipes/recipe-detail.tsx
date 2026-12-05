import { useState } from "react";
import { RecipeWithDetails } from "@/lib/types";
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
import { IconMaximize, IconTrash } from "@tabler/icons-react";
import { ScalableText } from "@/components/recipes/scalable-text";
import { Separator } from "@/components/ui/separator";
import { RecipeHero } from "@/components/recipes/recipe-hero";
import { RecipeHeading } from "@/components/recipes/recipe-heading";
import { RecipePortions } from "@/components/recipes/recipe-portions";
import { RecipeIngredientList } from "@/components/recipes/recipe-ingredient-list";

export function RecipeDetail({
    recipe,
    portions,
    portionsFactor,
    onPortionsChange,
    onCook,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    portionsFactor: number;
    onPortionsChange: (portions: number) => void;
    onCook: () => void;
}) {
    const [deleteOpen, setDeleteOpen] = useState<boolean>(false);

    return (
        <motion.div className="xl:flex xl:h-full xl:min-h-0 xl:flex-col">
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

            <RecipeHero image={recipe.image} id={recipe.id} onDelete={() => setDeleteOpen(true)} />

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 xl:flex-1 xl:min-h-0">
                <div className="flex flex-col gap-4 sm:gap-2 xl:pr-4 xl:border-r xl:min-h-0">
                    <RecipeHeading recipe={recipe} />
                    <RecipePortions portions={portions} onChange={onPortionsChange} />
                    <div className="xl:flex-1 xl:min-h-0 xl:overflow-y-auto xl:pb-4">
                        <RecipeIngredientList ingredients={recipe.ingredients} portionsFactor={portionsFactor} />
                    </div>
                </div>
                <Separator className="xl:hidden" />
                <div className="flex flex-col gap-1 xl:min-h-0">
                    <div className="flex justify-between mb-1 xl:shrink-0">
                        <h4 className="mb-1">Postup</h4>
                        <Button size="icon" variant="ghost" className="xl:hidden" onClick={onCook}>
                            <IconMaximize />
                        </Button>
                    </div>
                    <div className="flex flex-col gap-1 xl:flex-1 xl:min-h-0 xl:overflow-y-auto xl:pb-4">
                        {recipe.steps.map((step, index) => (
                            <div key={step.id}>
                                <div className="flex gap-2">
                                    <h3 className="text-primary min-w-6 self-start -mt-1">{step.stepOrder + 1}.</h3>
                                    <span className="whitespace-pre-wrap">
                                        <ScalableText text={step.content} factor={portionsFactor} />
                                    </span>
                                </div>
                                {index < recipe.steps.length - 1 && <Separator className="my-4 mx-auto max-w-2/3 " />}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
