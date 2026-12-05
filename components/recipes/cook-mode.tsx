"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { IconCheck, IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { RecipeWithDetails } from "@/lib/types";
import { pluralize } from "@/lib/utils";
import { PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { Button } from "@/components/ui/button";
import { CookProgress } from "@/components/recipes/cook-progress";
import { CookStep } from "@/components/recipes/cook-step";

const stepSlide = {
    enter: (direction: number) => ({ x: direction * 48, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (direction: number) => ({ x: direction * -48, opacity: 0 }),
};

export function CookMode({
    recipe,
    portions,
    portionsFactor,
    onClose,
}: {
    recipe: RecipeWithDetails;
    portions: number;
    portionsFactor: number;
    onClose: () => void;
}) {
    const stepCount = recipe.steps.length;
    const [stepIndex, setStepIndex] = useState(0);
    const [slideDirection, setSlideDirection] = useState(1);
    const isLastStep = stepIndex === stepCount - 1;

    function goToStep(nextIndex: number) {
        if (nextIndex < 0 || nextIndex > stepCount - 1) return;
        setSlideDirection(nextIndex > stepIndex ? 1 : -1);
        setStepIndex(nextIndex);
    }

    return (
        <MotionConfig reducedMotion="user">
            <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
                <DialogPrimitive.Portal forceMount>
                    <DialogPrimitive.Content forceMount asChild aria-describedby={undefined}>
                        <motion.div
                            className="fixed inset-0 z-50 flex flex-col bg-ink-deep pt-[env(safe-area-inset-top)] outline-none"
                            initial={{ y: "100%" }}
                            animate={{ y: 0 }}
                            exit={{ y: "100%" }}
                            transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                        >
                            <header className="flex items-center gap-3 px-4 pt-4 pb-2.5 lg:px-7 lg:pt-5 lg:pb-3.5">
                                <DialogPrimitive.Close asChild>
                                    <Button variant="secondary" size="icon" aria-label="Ukončit vaření">
                                        <IconX />
                                    </Button>
                                </DialogPrimitive.Close>
                                <div className="min-w-0 flex-1 text-center">
                                    <DialogPrimitive.Title className="truncate font-serif text-[1.1rem]">
                                        {recipe.name}
                                    </DialogPrimitive.Title>
                                    <p className="text-[.72rem] text-nori-light">
                                        {portions} {pluralize(portions, PORTIONS_PLURAL_FORMS)}
                                    </p>
                                </div>
                                <span className="size-11" />
                            </header>

                            <CookProgress stepCount={stepCount} reachedSteps={stepIndex + 1} />

                            <p aria-live="polite" className="sr-only">
                                Krok {stepIndex + 1} z {stepCount}
                            </p>

                            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5.5 pt-6.5 pb-3 [scrollbar-width:none]">
                                <AnimatePresence mode="wait" custom={slideDirection} initial={false}>
                                    <motion.div
                                        key={stepIndex}
                                        custom={slideDirection}
                                        variants={stepSlide}
                                        initial="enter"
                                        animate="center"
                                        exit="exit"
                                        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
                                    >
                                        <CookStep
                                            step={recipe.steps[stepIndex]}
                                            stepNumber={stepIndex + 1}
                                            stepCount={stepCount}
                                            portionsFactor={portionsFactor}
                                        />
                                    </motion.div>
                                </AnimatePresence>
                            </div>

                            <nav
                                aria-label="Kroky"
                                className="grid grid-cols-[64px_1fr] gap-2.5 px-4 pt-3 pb-[max(1.125rem,env(safe-area-inset-bottom))]"
                            >
                                <Button
                                    variant="secondary"
                                    className="h-16 px-0"
                                    onClick={() => goToStep(stepIndex - 1)}
                                    disabled={stepIndex === 0}
                                    aria-label="Předchozí krok"
                                >
                                    <IconChevronLeft className="size-5.5" />
                                </Button>
                                <Button
                                    className="h-16 text-xl"
                                    onClick={() => goToStep(stepIndex + 1)}
                                    disabled={isLastStep}
                                >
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
                            </nav>
                        </motion.div>
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </MotionConfig>
    );
}
