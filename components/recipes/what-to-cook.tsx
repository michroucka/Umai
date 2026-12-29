"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { IconArrowsShuffle } from "@tabler/icons-react";
import { RecipeWithTags } from "@/lib/types";
import { buildPickPool, pickRecipe } from "@/lib/recipes/pick-recipe";
import { cn, formatPrepTime, pluralize } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { CookSheetContent } from "@/components/recipes/cook-sheet";
import { RecipePhoto } from "@/components/recipes/recipe-photo";

const SLOT_DELAYS_MS = [70, 70, 80, 90, 110, 140, 180, 240, 320];
const RECIPE_PLURAL_FORMS = { one: "recept", few: "recepty", other: "receptů" };

type Roll = { pool: RecipeWithTags[]; skippedRecent: boolean };

export function WhatToCook({
    recipes,
    recentlyCookedIds,
    isFiltering,
    className,
}: {
    recipes: RecipeWithTags[];
    recentlyCookedIds: number[];
    isFiltering: boolean;
    className?: string;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [roll, setRoll] = useState<Roll>({ pool: [], skippedRecent: false });
    const [slotRecipe, setSlotRecipe] = useState<RecipeWithTags | null>(null);
    const [slotTick, setSlotTick] = useState(0);
    const [pickedRecipe, setPickedRecipe] = useState<RecipeWithTags | null>(null);
    const [isRolling, setIsRolling] = useState(false);
    const pendingTimeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
    const rerollButton = useRef<HTMLButtonElement>(null);
    const refocusRerollAfterRoll = useRef(false);

    function clearPendingTimeouts() {
        pendingTimeouts.current.forEach(clearTimeout);
        pendingTimeouts.current = [];
    }

    useEffect(() => clearPendingTimeouts, []);

    // The result is inert while rolling, which takes focus away from "Jiný"; give it back once the pick lands.
    useEffect(() => {
        if (isRolling || !refocusRerollAfterRoll.current) return;
        refocusRerollAfterRoll.current = false;
        rerollButton.current?.focus();
    }, [isRolling]);

    function rollSlot(pool: RecipeWithTags[], previousId: number | null) {
        clearPendingTimeouts();
        const finalPick = pickRecipe(pool, previousId);
        if (!finalPick) return;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setSlotRecipe(finalPick);
            setPickedRecipe(finalPick);
            setIsRolling(false);
            return;
        }

        // The last tick lands on the pick made up front, so "Jiný" never repeats the recipe just shown.
        const tickRecipes: RecipeWithTags[] = [];
        let previousTickId = previousId;
        for (let tick = 0; tick < SLOT_DELAYS_MS.length - 1; tick++) {
            const tickRecipe = pickRecipe(pool, previousTickId)!;
            tickRecipes.push(tickRecipe);
            previousTickId = tickRecipe.id;
        }
        tickRecipes.push(finalPick);

        setIsRolling(true);
        let elapsedMs = 0;
        pendingTimeouts.current = SLOT_DELAYS_MS.map((delayMs, tick) => {
            elapsedMs += delayMs;
            return setTimeout(() => {
                setSlotRecipe(tickRecipes[tick]);
                setSlotTick((count) => count + 1);
                if (tick === SLOT_DELAYS_MS.length - 1) {
                    pendingTimeouts.current = [];
                    setPickedRecipe(finalPick);
                    setIsRolling(false);
                }
            }, elapsedMs);
        });
    }

    function changeOpen(open: boolean) {
        setIsOpen(open);
        refocusRerollAfterRoll.current = false;
        if (!open) {
            clearPendingTimeouts();
            setIsRolling(false);
            return;
        }
        const nextRoll = buildPickPool(recipes, recentlyCookedIds);
        setRoll(nextRoll);
        setSlotRecipe(null);
        setPickedRecipe(null);
        rollSlot(nextRoll.pool, null);
    }

    function rollAnother(previousId: number) {
        refocusRerollAfterRoll.current = document.activeElement === rerollButton.current;
        rollSlot(roll.pool, previousId);
    }

    if (recipes.length === 0) return null;

    const poolSize = roll.pool.length;
    const pickedMeta = pickedRecipe
        ? [pickedRecipe.prepTime ? formatPrepTime(pickedRecipe.prepTime) : null, pickedRecipe.tags.join(", ") || null]
              .filter(Boolean)
              .join(" · ")
        : "";

    return (
        <Dialog open={isOpen} onOpenChange={changeOpen}>
            <DialogTrigger asChild>
                <button
                    type="button"
                    className={cn(
                        "w-full bg-linear-[120deg] from-nori to-[#263d30] rounded-card px-4 py-3.5 flex items-center gap-3.5 text-left active:scale-98 transition-transform duration-250 ease-spring lg:py-1 lg:px-3.5",
                        className,
                    )}
                >
                    <span className="size-11 rounded-[14px] bg-rice/10 grid place-items-center text-yuzu shrink-0 lg:size-9.5 lg:rounded-xl">
                        <IconArrowsShuffle size={22} aria-hidden />
                    </span>
                    <span>
                        <span className="block font-bold tracking-tight text-lg lg:text-base">Náhodný recept</span>
                        <span className="block text-[0.9rem] text-rice-dim">
                            {isFiltering ? "Vylosovat z výsledků" : "Vylosovat ze seznamu"}
                        </span>
                    </span>
                </button>
            </DialogTrigger>
            <CookSheetContent
                title="Náhodný recept"
                description={
                    <>
                        <span>
                            {poolSize} {pluralize(poolSize, RECIPE_PLURAL_FORMS)} ve hře
                        </span>
                        {roll.skippedRecent && (
                            <>
                                <span aria-hidden> · </span>
                                <span>bez receptů z posledního týdne</span>
                            </>
                        )}
                    </>
                }
            >
                <MotionConfig reducedMotion="user">
                    <div
                        className="min-h-16 rounded-2xl bg-ink grid place-items-center my-4 overflow-hidden px-4 py-2"
                        aria-hidden
                    >
                        {slotRecipe && (
                            <motion.p
                                key={slotTick}
                                className={cn(
                                    "font-bold tracking-tight text-[1.35rem] leading-tight max-w-full text-center",
                                    isRolling ? "truncate" : "line-clamp-2 text-balance",
                                )}
                                initial={{ y: "-60%", opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                transition={{ duration: 0.12, ease: "easeOut" }}
                            >
                                {slotRecipe.name}
                            </motion.p>
                        )}
                    </div>
                </MotionConfig>
                <p aria-live="polite" className="sr-only">
                    {isRolling ? "" : (pickedRecipe?.name ?? "")}
                </p>
                {pickedRecipe && (
                    // Dimmed on a wrapper of its own: animate-rise fills forwards at full opacity and would override it.
                    <div className={cn("transition-opacity duration-200", isRolling && "opacity-50")} inert={isRolling}>
                        <div className="animate-rise">
                            <div className="aspect-4/3 rounded-card overflow-hidden shadow-photo">
                                <RecipePhoto src={pickedRecipe.image} id={pickedRecipe.id} size="full" />
                            </div>
                            {pickedMeta && (
                                <p data-testid="picked-meta" className="text-[0.8rem] text-rice-dim mt-5">
                                    {pickedMeta}
                                </p>
                            )}
                            <div className="grid grid-cols-2 gap-2.5 mt-4">
                                <Button ref={rerollButton} variant="slate" onClick={() => rollAnother(pickedRecipe.id)}>
                                    <IconArrowsShuffle data-icon="inline-start" />
                                    Jiný
                                </Button>
                                <Button asChild>
                                    <Link
                                        href={`/recipes/${pickedRecipe.id}`}
                                        transitionTypes={["nav-forward"]}
                                        onClick={() => changeOpen(false)}
                                    >
                                        Otevřít
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </CookSheetContent>
        </Dialog>
    );
}
