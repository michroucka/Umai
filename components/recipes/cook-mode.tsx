"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AnimatePresence, MotionConfig, motion, type PanInfo } from "motion/react";
import { IconArrowLeft, IconArrowRight, IconChevronLeft, IconList, IconX } from "@tabler/icons-react";
import { RecipeWithDetails } from "@/lib/types";
import { recordCook } from "@/lib/actions/record-cook";
import { cn, pluralize } from "@/lib/utils";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { Button } from "@/components/ui/button";
import { CookProgress, MAX_STEPS_IN_HEADER } from "@/components/recipes/cook-progress";
import { CookStep } from "@/components/recipes/cook-step";
import { CookDone, CookNoteForm } from "@/components/recipes/cook-done";
import { CookStepIngredients } from "@/components/recipes/cook-step-ingredients";
import { CookIngredientChecklist } from "@/components/recipes/cook-ingredient-checklist";
import { CookSheetContent } from "@/components/recipes/cook-sheet";
import { CookTimerButton, CookTimerList } from "@/components/recipes/cook-timers";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { ingredientsMentionedInStep } from "@/lib/recipes/step-ingredients";
import { STEP_SLIDE_PX, stepExitX } from "@/lib/cook/step-slide";

type StepSlide = { direction: number; releasedAtX: number };

const stepSlide = {
    enter: ({ direction }: StepSlide) => ({ x: direction * STEP_SLIDE_PX, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: ({ direction, releasedAtX }: StepSlide) => ({ x: stepExitX(direction, releasedAtX), opacity: 0 }),
};

// The labels are wide in Corben, so on the narrowest phones they shrink to fit beside the two round buttons.
const nextButtonClass = "min-w-0 flex-1 px-2 text-[clamp(1rem,5.3vw,1.45rem)]";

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
                                "fixed inset-0 z-50 flex flex-col bg-nori pt-[env(safe-area-inset-top)] text-rice outline-none",
                                "lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr_auto_auto]",
                                "lg:[grid-template-areas:'top_side'_'step_side'_'timers_side'_'nav_side']",
                            )}
                            initial={{ y: "100%" }}
                            animate={{ y: 0 }}
                            exit={{ y: "100%" }}
                            transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                        >
                            <DialogPrimitive.Title className="sr-only">{recipe.name}</DialogPrimitive.Title>
                            <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-4.5 pt-4.5 lg:[grid-area:top] lg:px-10 lg:pt-7.5">
                                <DialogPrimitive.Close asChild>
                                    <Button variant="secondary" size="icon-lg" aria-label="Ukončit vaření">
                                        <IconX />
                                    </Button>
                                </DialogPrimitive.Close>
                                <CookProgress
                                    stepCount={stepCount}
                                    reachedSteps={stepIndex + 1}
                                    className={stepCount > MAX_STEPS_IN_HEADER ? "order-last w-full" : "flex-1"}
                                />
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button
                                            variant="secondary"
                                            size="icon-lg"
                                            aria-label="Všechny suroviny"
                                            className="lg:invisible"
                                        >
                                            <IconList />
                                        </Button>
                                    </DialogTrigger>
                                    <CookSheetContent title="Suroviny" description={portionsLabel}>
                                        <div className="mt-2">{ingredientChecklist}</div>
                                    </CookSheetContent>
                                </Dialog>
                            </header>

                            <p aria-live="polite" className="sr-only">
                                {isDone ? "Hotovo" : `Krok ${stepIndex + 1} z ${stepCount}`}
                            </p>

                            <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-6 pt-8 pb-4 [scrollbar-width:none] md:px-10 md:pt-12 lg:[grid-area:step] lg:px-16">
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
                                        className="mx-auto w-full max-w-[760px] grow touch-pan-y lg:mx-0 lg:max-w-none"
                                    >
                                        {isDone ? (
                                            <CookDone />
                                        ) : (
                                            <CookStep
                                                step={recipe.steps[stepIndex]}
                                                stepNumber={stepIndex + 1}
                                                portionsFactor={portionsFactor}
                                                recipe={{ id: recipe.id, name: recipe.name }}
                                                shouldIgnoreTap={isDragging}
                                            />
                                        )}
                                        {stepIndex === 0 && !isDone && <ArrowKeysHint />}
                                    </motion.div>
                                </AnimatePresence>
                            </div>

                            <CookTimerList
                                recipeId={recipe.id}
                                className="mx-auto w-full max-w-[796px] overflow-x-auto px-4.5 pb-3.5 [scrollbar-width:none] lg:mx-0 lg:max-w-none lg:flex-wrap lg:overflow-visible lg:px-16 lg:[grid-area:timers] lg:*:grow-0"
                            />

                            <aside
                                aria-label="Suroviny"
                                className="surface-sheet hidden rounded-tl-sheet px-(--sheet-x) pt-7 pb-6 [--sheet-x:1.75rem] lg:block lg:overflow-x-hidden lg:overflow-y-auto lg:[grid-area:side] lg:[scrollbar-width:thin]"
                            >
                                <CookStepIngredients
                                    ingredients={stepIngredients}
                                    portionsFactor={portionsFactor}
                                    className="mb-7"
                                    emptyMessage={isDone ? "Hotovo, všechny kroky prošlé." : "Žádné nové suroviny."}
                                />
                                <div className="mb-1 flex items-baseline justify-between gap-3">
                                    <h3 className="text-[1.25rem] leading-tight font-extrabold text-leaf">
                                        Všechny suroviny
                                    </h3>
                                    <p>{portionsLabel}</p>
                                </div>
                                {ingredientChecklist}
                            </aside>

                            <div className="rounded-t-sheet px-4.5 pt-4 pb-(--action-bar-bottom) max-lg:surface-sheet lg:px-16 lg:pb-10 lg:[grid-area:nav]">
                                <div className="mx-auto max-w-[760px] lg:mx-0 lg:max-w-[560px]">
                                    {stepIngredients.length > 0 && (
                                        <CookStepIngredients
                                            ingredients={stepIngredients}
                                            portionsFactor={portionsFactor}
                                            className="mb-3 max-h-[32dvh] overflow-y-auto px-1.5 lg:hidden"
                                            headingClassName="sr-only"
                                        />
                                    )}
                                    {isDone && (
                                        <CookNoteForm
                                            cookId={cookId}
                                            recordFailed={cookRecordFailed}
                                            note={cookNote}
                                            onNoteChange={setCookNote}
                                            saved={cookNoteSaved}
                                            onSaved={() => setCookNoteSaved(true)}
                                        />
                                    )}
                                    <nav aria-label="Kroky" className="flex gap-2.5">
                                        <Button
                                            variant="secondary"
                                            size="icon-main"
                                            onClick={() => goToStep(stepIndex - 1)}
                                            disabled={stepIndex === 0}
                                            aria-label="Předchozí krok"
                                        >
                                            <IconChevronLeft />
                                        </Button>
                                        {!isDone && <CookTimerButton recipe={recipe} />}
                                        {isDone ? (
                                            <DialogPrimitive.Close asChild>
                                                <Button
                                                    variant={cookNoteSaved ? "default" : "secondary"}
                                                    size="main"
                                                    className={nextButtonClass}
                                                >
                                                    Zpět na recept
                                                </Button>
                                            </DialogPrimitive.Close>
                                        ) : (
                                            <Button
                                                size="main"
                                                className={nextButtonClass}
                                                onClick={() => goToStep(stepIndex + 1)}
                                            >
                                                {isLastStep ? "Hotovo" : "Další krok"}
                                            </Button>
                                        )}
                                    </nav>
                                </div>
                            </div>
                        </motion.div>
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </MotionConfig>
    );
}

function ArrowKeysHint() {
    return (
        <p className="mt-6 hidden text-[1.05rem] text-muted-foreground lg:block">
            Mezi kroky přepínej šipkami{" "}
            <kbd className="inline-flex rounded-lg bg-field p-1.5 align-middle text-foreground">
                <IconArrowLeft className="size-4" role="img" aria-label="vlevo" />
            </kbd>{" "}
            <kbd className="inline-flex rounded-lg bg-field p-1.5 align-middle text-foreground">
                <IconArrowRight className="size-4" role="img" aria-label="vpravo" />
            </kbd>{" "}
            na klávesnici
        </p>
    );
}
