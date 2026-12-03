import { formatAmount, parseHoursMinutes } from "@/lib/utils";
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
import { IconEdit, IconMaximize, IconTrash, IconX } from "@tabler/icons-react";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { ScalableText } from "@/components/recipes/scalable-text";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { PortionStepper } from "@/components/recipes/portion-stepper";

export function RecipeDetail({
    recipe,
    portions,
    portionsFactor,
    onPortionsChange,
    maxPortions,
    minPortions,
    onCook,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    portionsFactor: number;
    onPortionsChange: (portions: number) => void;
    maxPortions: number;
    minPortions: number;
    onCook: () => void;
}) {
    const [deleteOpen, setDeleteOpen] = useState<boolean>(false);
    const prepTime = recipe.prepTime ? parseHoursMinutes(recipe.prepTime) : null;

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

            <div className="flex justify-between mb-4 xl:shrink-0">
                <Button variant="outline" asChild>
                    <Link href="/">
                        <IconX /> Zavřít
                    </Link>
                </Button>
                <div className="flex gap-2">
                    <Button variant="secondary" asChild>
                        <Link href={`/recipes/${recipe.id}/edit`}>
                            <IconEdit /> Upravit
                        </Link>
                    </Button>
                    <Button variant="destructive" size="icon" onClick={() => setDeleteOpen(true)}>
                        <IconTrash />
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 xl:flex-1 xl:min-h-0">
                <div className="flex flex-col gap-4 sm:gap-2 xl:pr-4 xl:border-r xl:min-h-0">
                    <div className="flex flex-col sm:flex-row gap-2 xl:shrink-0">
                        {recipe.image && (
                            <div className="relative w-full sm:w-64 sm:min-w-64 mb-0 sm:mb-4 aspect-video rounded-md bg-muted/40 flex items-center justify-center overflow-hidden">
                                <img src={recipe.image} alt="" className="aspect-video w-full object-cover" />
                            </div>
                        )}
                        <div className="flex flex-col gap-2">
                            <div className="flex flex-col gap-0.5">
                                <h3>{recipe.name}</h3>
                                {recipe.description && <p className="m-0 leading-5 text-sm">{recipe.description}</p>}
                            </div>
                            <div className="flex max-sm:justify-between sm:gap-8 text-center">
                                <div>
                                    <p>Porce</p>
                                    <PortionStepper
                                        value={portions}
                                        min={minPortions}
                                        max={maxPortions}
                                        onChange={onPortionsChange}
                                    />
                                </div>
                                {prepTime && (
                                    <div>
                                        <p>Čas přípravy</p>
                                        <Badge size="lg">
                                            {prepTime.hours > 0 && `${prepTime.hours} h`}{" "}
                                            {prepTime.minutes > 0 && `${prepTime.minutes} min`}
                                        </Badge>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col gap-2 xl:flex-1 xl:min-h-0">
                        <h4 className="mb-1 xl:shrink-0">Ingredience</h4>
                        <div className="flex flex-col gap-2 xl:flex-1 xl:min-h-0 xl:overflow-y-auto xl:pb-4">
                            {recipe.ingredients.map((ingredient) => {
                                const amount = ingredient.amount
                                    ? formatAmount(ingredient.amount * portionsFactor)
                                    : null;

                                return (
                                    <Field key={ingredient.id} orientation="horizontal" className="group">
                                        <Checkbox
                                            id={`ingredient-${ingredient.id}`}
                                            name={`ingredient-${ingredient.id}`}
                                        />
                                        <FieldContent className="gap-0">
                                            <FieldLabel
                                                htmlFor={`ingredient-${ingredient.id}`}
                                                className="gap-1 group-has-data-[state=checked]:line-through group-has-data-[state=checked]:text-muted-foreground"
                                            >
                                                <span className="font-bold">{ingredient.name}</span> • {amount ?? ""}{" "}
                                                {ingredient.unit}
                                            </FieldLabel>
                                            {ingredient.note && (
                                                <FieldDescription className="group-has-data-[state=checked]:line-through group-has-data-[state=checked]:opacity-75">
                                                    <ScalableText text={ingredient.note} factor={portionsFactor} />
                                                </FieldDescription>
                                            )}
                                        </FieldContent>
                                    </Field>
                                );
                            })}
                        </div>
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
