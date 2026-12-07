"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AnimatePresence, MotionConfig, motion, type PanInfo } from "motion/react";
import {
    IconArrowLeft,
    IconArrowRight,
    IconCheck,
    IconChevronLeft,
    IconChevronRight,
    IconList,
    IconX,
} from "@tabler/icons-react";
import { RecipeWithDetails } from "@/lib/types";
import { recordCook } from "@/lib/actions/record-cook";
import { cn, pluralize } from "@/lib/utils";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { Button } from "@/components/ui/button";
import { CookProgress } from "@/components/recipes/cook-progress";
import { CookStep } from "@/components/recipes/cook-step";
import { CookDone } from "@/components/recipes/cook-done";
import { CookStepIngredients } from "@/components/recipes/cook-step-ingredients";
import { CookIngredientChecklist } from "@/components/recipes/cook-ingredient-checklist";
import { CookSheetContent } from "@/components/recipes/cook-sheet";
import { CookTimers } from "@/components/recipes/cook-timers";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { ingredientsMentionedInStep } from "@/lib/recipes/step-ingredients";
import { STEP_SLIDE_PX, stepExitX } from "@/lib/cook/step-slide";

type StepSlide = { direction: number; releasedAtX: number };

const stepSlide = {
    enter: ({ direction }: StepSlide) => ({ x: direction * STEP_SLIDE_PX, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: ({ direction, releasedAtX }: StepSlide) => ({ x: stepExitX(direction, releasedAtX), opacity: 0 }),
};

const SWIPE_THRESHOLD_PX = 60;

function isTypingTarget(target: EventTarget | null) {
    return (
        target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
    );
}

// The sheets inside cook mode are dialogs of their own; arrow keys there belong to them.
function isSheetOpen() {
    return document.querySelector('[data-slot="dialog-content"]') !== null;
}

export function CookMode({
    recipe,
    portions,
    portionsFactor,
    onClose,
    onCookFinished,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    portionsFactor: number;
    onClose: () => void;
    onCookFinished: () => void;
}) {
    const stepCount = recipe.steps.length;
    const [stepIndex, setStepIndex] = useState(0);
    const [cookId, setCookId] = useState<number | null>(null);
    const [cookRecordFailed, setCookRecordFailed] = useState(false);
    // Held here because the done screen unmounts when the user swipes back to the last step.
    const [cookNote, setCookNote] = useState("");
    const [cookNoteSaved, setCookNoteSaved] = useState(false);
    const [slide, setSlide] = useState<StepSlide>({ direction: 1, releasedAtX: 0 });
    // One past the last step is the "hotovo" screen.
    const isDone = stepIndex === stepCount;
    const isLastStep = stepIndex === stepCount - 1;
    const cookRecorded = useRef(false);
    const isDraggingRef = useRef(false);
    const stepIngredients = isDone
        ? []
        : ingredientsMentionedInStep(recipe.ingredients, recipe.steps[stepIndex].content);
    const stepIngredientIds = new Set(stepIngredients.map((ingredient) => ingredient.id));
    const portionsLabel = `${portions} ${pluralize(portions, PORTIONS_PLURAL_FORMS)}`;

    const [checkedIngredientIds, setCheckedIngredientIds] = useState<ReadonlySet<number>>(new Set());

    function toggleIngredient(ingredientId: number) {
        setCheckedIngredientIds((checked) => {
            const next = new Set(checked);
            if (!next.delete(ingredientId)) next.add(ingredientId);
            return next;
        });
    }

    const ingredientChecklist = (
        <CookIngredientChecklist
            ingredients={recipe.ingredients}
            portionsFactor={portionsFactor}
            checkedIds={checkedIngredientIds}
            highlightedIds={stepIngredientIds}
            onToggle={toggleIngredient}
        />
    );

    function goToStep(nextIndex: number, releasedAtX = 0) {
        if (nextIndex < 0 || nextIndex > stepCount) return;
        setSlide({ direction: nextIndex > stepIndex ? 1 : -1, releasedAtX });
        setStepIndex(nextIndex);
    }

    function isDragging() {
        return isDraggingRef.current;
    }

    function markDragStarted() {
        isDraggingRef.current = true;
    }

    function changeStepOnSwipe(_: PointerEvent | MouseEvent | TouchEvent, { offset }: PanInfo) {
        // The click of a mouse drag still fires after the drag ends, so taps are ignored a moment longer.
        setTimeout(() => {
            isDraggingRef.current = false;
        }, 0);
        if (Math.abs(offset.x) < SWIPE_THRESHOLD_PX || Math.abs(offset.x) < Math.abs(offset.y)) return;
        goToStep(stepIndex + (offset.x < 0 ? 1 : -1), offset.x);
    }

    const changeStepOnArrowKey = useEffectEvent((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (isTypingTarget(event.target) || isSheetOpen()) return;
        if (event.key === "ArrowRight") goToStep(stepIndex + 1);
        if (event.key === "ArrowLeft") goToStep(stepIndex - 1);
    });

    useEffect(() => {
        if (!isDone || cookRecorded.current) return;
        cookRecorded.current = true;
        recordCook(recipe.id).then(setCookId, () => setCookRecordFailed(true));
        onCookFinished();
    }, [isDone, recipe.id, onCookFinished]);

    useEffect(() => {
        document.addEventListener("keydown", changeStepOnArrowKey);
        return () => document.removeEventListener("keydown", changeStepOnArrowKey);
    }, []);

    return (
        <MotionConfig reducedMotion="user">
            <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
                <DialogPrimitive.Portal forceMount>
                    {/* Invisible, but Radix locks the page scroll through the overlay, so the detail underneath
                        cannot scroll away while cooking. */}
                    <DialogPrimitive.Overlay forceMount className="fixed inset-0 z-50" />
                    <DialogPrimitive.Content forceMount asChild aria-describedby={undefined}>
                        <motion.div
                            className={cn(
                                "fixed inset-0 z-50 flex flex-col bg-ink-deep pt-[env(safe-area-inset-top)] outline-none",
                                "md:px-[max(1.5rem,calc((100%-760px)/2))] lg:px-0",
                                "lg:grid lg:grid-cols-[1fr_380px] lg:grid-rows-[auto_auto_auto_1fr_auto]",
                                "lg:[grid-template-areas:'top_top'_'prog_prog'_'step_timers'_'step_side'_'nav_side']",
                            )}
                            initial={{ y: "100%" }}
                            animate={{ y: 0 }}
                            exit={{ y: "100%" }}
                            transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                        >
                            <header className="flex items-center gap-3 px-4 pt-4 pb-2.5 lg:[grid-area:top] lg:px-7 lg:pt-5 lg:pb-3.5">
                                <DialogPrimitive.Close asChild>
                                    <Button variant="slate" size="icon" aria-label="Ukončit vaření">
                                        <IconX />
                                    </Button>
                                </DialogPrimitive.Close>
                                <div className="min-w-0 flex-1 text-center">
                                    <DialogPrimitive.Title className="truncate font-serif text-[1.1rem]">
                                        {recipe.name}
                                    </DialogPrimitive.Title>
                                    <p className="text-[.72rem] text-nori-light">{portionsLabel}</p>
                                </div>
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button
                                            variant="slate"
                                            size="icon"
                                            aria-label="Všechny suroviny"
                                            className="lg:invisible"
                                        >
                                            <IconList />
                                        </Button>
                                    </DialogTrigger>
                                    <CookSheetContent title="Suroviny" description={portionsLabel}>
                                        {ingredientChecklist}
                                    </CookSheetContent>
                                </Dialog>
                            </header>

                            <CookProgress stepCount={stepCount} reachedSteps={stepIndex + 1} />

                            <p aria-live="polite" className="sr-only">
                                {isDone ? "Hotovo" : `Krok ${stepIndex + 1} z ${stepCount}`}
                            </p>

                            <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-5.5 pt-6.5 pb-3 [scrollbar-width:none] lg:[grid-area:step] lg:px-16 lg:pt-12 lg:pb-6">
                                <AnimatePresence mode="wait" custom={slide} initial={false}>
                                    <motion.div
                                        key={stepIndex}
                                        custom={slide}
                                        variants={stepSlide}
                                        initial="enter"
                                        animate="center"
                                        exit="exit"
                                        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
                                        drag="x"
                                        dragDirectionLock
                                        dragSnapToOrigin
                                        dragElastic={0.35}
                                        onDragStart={markDragStarted}
                                        onDragEnd={changeStepOnSwipe}
                                        className="grow touch-pan-y"
                                    >
                                        {isDone ? (
                                            <CookDone
                                                cookId={cookId}
                                                recordFailed={cookRecordFailed}
                                                note={cookNote}
                                                onNoteChange={setCookNote}
                                                saved={cookNoteSaved}
                                                onSaved={() => setCookNoteSaved(true)}
                                            />
                                        ) : (
                                            <CookStep
                                                step={recipe.steps[stepIndex]}
                                                stepNumber={stepIndex + 1}
                                                stepCount={stepCount}
                                                portionsFactor={portionsFactor}
                                                recipe={{ id: recipe.id, name: recipe.name }}
                                                shouldIgnoreTap={isDragging}
                                            />
                                        )}
                                        {stepIngredients.length > 0 && (
                                            <CookStepIngredients
                                                ingredients={stepIngredients}
                                                portionsFactor={portionsFactor}
                                                className="mt-6.5 lg:hidden"
                                                itemClassName="bg-slate"
                                                shouldIgnoreTap={isDragging}
                                            />
                                        )}
                                        {stepIndex === 0 && !isDone && <StepSwitchHint />}
                                    </motion.div>
                                </AnimatePresence>
                            </div>

                            <CookTimers
                                recipe={recipe}
                                className="overflow-x-auto px-4 pt-2.5 pb-1 [scrollbar-width:none] lg:[grid-area:timers] lg:mt-4.5 lg:flex-wrap lg:overflow-visible lg:rounded-tl-3xl lg:bg-ink lg:px-6 lg:pt-6 lg:pb-0"
                            />

                            <aside
                                aria-label="Suroviny"
                                className="hidden lg:block lg:[grid-area:side] lg:overflow-y-auto lg:bg-ink lg:px-6 lg:pt-4.5 lg:pb-6 lg:[scrollbar-width:thin]"
                            >
                                <CookStepIngredients
                                    ingredients={stepIngredients}
                                    portionsFactor={portionsFactor}
                                    className="mb-6.5"
                                    itemClassName="bg-nori"
                                    emptyMessage={isDone ? "Hotovo, všechny kroky prošlé." : "Žádné nové suroviny."}
                                />
                                <h3 className="mb-1 text-[.8rem] font-medium uppercase tracking-widest text-rice-dim">
                                    Všechny suroviny · {portionsLabel}
                                </h3>
                                {ingredientChecklist}
                            </aside>

                            <nav
                                aria-label="Kroky"
                                className="grid grid-cols-[64px_1fr] gap-2.5 px-4 pt-3 pb-[max(1.125rem,env(safe-area-inset-bottom))] lg:[grid-area:nav] lg:grid-cols-[88px_minmax(0,420px)] lg:px-16 lg:pb-7"
                            >
                                <Button
                                    variant="slate"
                                    className="h-16 px-0"
                                    onClick={() => goToStep(stepIndex - 1)}
                                    disabled={stepIndex === 0}
                                    aria-label="Předchozí krok"
                                >
                                    <IconChevronLeft className="size-5.5" />
                                </Button>
                                {isDone ? (
                                    <DialogPrimitive.Close asChild>
                                        <Button className="h-16 text-xl">Zpět na recept</Button>
                                    </DialogPrimitive.Close>
                                ) : (
                                    <Button className="h-16 text-xl" onClick={() => goToStep(stepIndex + 1)}>
                                        {isLastStep ? (
                                            <>
                                                <IconCheck className="size-5.5" />
                                                Hotovo
                                            </>
                                        ) : (
                                            <>
                                                Další krok
                                                <IconChevronRight className="size-5.5" />
                                            </>
                                        )}
                                    </Button>
                                )}
                            </nav>
                        </motion.div>
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </MotionConfig>
    );
}

function StepSwitchHint() {
    return (
        <p className="mt-5.5 text-center text-[.8rem] text-rice-dim">
            <span className="lg:hidden">Swipe doleva pro další krok</span>
            <span className="hidden lg:inline">
                Mezi kroky přepínej šipkami{" "}
                <kbd className="inline-flex rounded-md bg-slate px-1.75 py-0.5 align-middle text-rice shadow-[inset_0_-2px_0_var(--color-line)]">
                    <IconArrowLeft className="size-3.5" role="img" aria-label="vlevo" />
                </kbd>{" "}
                <kbd className="inline-flex rounded-md bg-slate px-1.75 py-0.5 align-middle text-rice shadow-[inset_0_-2px_0_var(--color-line)]">
                    <IconArrowRight className="size-3.5" role="img" aria-label="vpravo" />
                </kbd>{" "}
                na klávesnici
            </span>
        </p>
    );
}
