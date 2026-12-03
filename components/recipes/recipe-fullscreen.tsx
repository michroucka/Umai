import { useState } from "react";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { RecipeWithDetails } from "@/lib/types";
import { Timer } from "@/components/recipes/timer";
import { ScalableText } from "@/components/recipes/scalable-text";
import { Ingredients } from "@/components/recipes/ingredients";
import { Button } from "@/components/ui/button";
import { IconChevronLeft, IconChevronRight, IconList, IconStopwatch, IconX } from "@tabler/icons-react";
import { ButtonGroup } from "@/components/ui/button-group";

export function RecipeFullscreen({
    recipe,
    portionsFactor,
    onClose,
}: {
    recipe: RecipeWithDetails;
    portionsFactor: number;
    onClose: () => void;
}) {
    const [currentStep, setCurrentStep] = useState<number>(0);
    const [swipeDirection, setSwipeDirection] = useState<number>(1);
    const variants = {
        enter: (dir: number) => ({ x: dir > 0 ? 300 : -300, opacity: 0 }),
        center: { x: 0, opacity: 1 },
        exit: (dir: number) => ({ x: dir > 0 ? -300 : 300, opacity: 0 }),
    };

    const [timerOpen, setTimerOpen] = useState<boolean>(false);
    const [ingredientsOpen, setIngredientsOpen] = useState<boolean>(false);
    const ingredientsDragControls = useDragControls();

    function paginate(newDirection: number) {
        const next = currentStep + newDirection;
        if (next < 0 || next > recipe.steps.length - 1) return;
        setSwipeDirection(newDirection);
        setCurrentStep(next);
    }

    return (
        <motion.div
            className="fixed inset-0 z-50 bg-background flex flex-col"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
        >
            <AnimatePresence mode="popLayout" custom={swipeDirection} initial={false}>
                <motion.div
                    className="flex-1 overflow-y-auto p-6"
                    key={currentStep}
                    custom={swipeDirection}
                    variants={variants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.7}
                    onDragEnd={(_, info) => {
                        const threshold = 50;
                        if (info.offset.x < -threshold) paginate(1);
                        else if (info.offset.x > threshold) paginate(-1);
                    }}
                >
                    <span className="text-lg whitespace-pre-wrap">
                        <span className="text-3xl font-semibold text-primary mr-2">
                            {recipe.steps[currentStep].stepOrder + 1}.
                        </span>
                        <ScalableText text={recipe.steps[currentStep].content} factor={portionsFactor} />
                    </span>
                </motion.div>
            </AnimatePresence>
            <AnimatePresence>
                {timerOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                    >
                        <Timer />
                    </motion.div>
                )}
            </AnimatePresence>
            <AnimatePresence>
                {ingredientsOpen && (
                    <>
                        <motion.div
                            className="fixed inset-0 z-60 bg-black/50"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIngredientsOpen(false)}
                        />

                        <motion.div
                            className="fixed inset-x-0 bottom-0 z-60 max-h-[60vh] overflow-y-auto rounded-t-2xl border-t bg-background p-4"
                            initial={{ y: "100%" }}
                            animate={{ y: 0 }}
                            exit={{ y: "100%" }}
                            transition={{ type: "tween", duration: 0.25, ease: "easeOut" }}
                            drag="y"
                            dragListener={false}
                            dragControls={ingredientsDragControls}
                            dragConstraints={{ top: 0, bottom: 0 }}
                            dragElastic={{ top: 0, bottom: 0.5 }}
                            onDragEnd={(_, info) => {
                                if (info.offset.y > 100) setIngredientsOpen(false);
                            }}
                        >
                            <div
                                className="-mx-4 -mt-4 mb-3 flex touch-none justify-center py-3"
                                onPointerDown={(e) => ingredientsDragControls.start(e)}
                            >
                                <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
                            </div>
                            <Ingredients ingredients={recipe.ingredients} portionsFactor={portionsFactor} />
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
            <div className="flex justify-between p-6 pt-3">
                <div className="flex gap-2">
                    <Button size="icon-xl" variant="outline" className="rounded-full" onClick={onClose}>
                        <IconX />
                    </Button>
                    <Button
                        size="icon-xl"
                        variant="outline"
                        className="rounded-full"
                        onClick={() => setTimerOpen(!timerOpen)}
                    >
                        <IconStopwatch />
                    </Button>
                    <Button
                        size="icon-xl"
                        variant="outline"
                        className="rounded-full"
                        onClick={() => setIngredientsOpen(!ingredientsOpen)}
                    >
                        <IconList />
                    </Button>
                </div>
                <div>
                    <ButtonGroup>
                        <Button
                            size="icon-xl"
                            variant="outline"
                            onClick={() => {
                                paginate(-1);
                            }}
                            disabled={currentStep === 0}
                        >
                            <IconChevronLeft />
                        </Button>
                        <Button
                            size="icon-xl"
                            variant="outline"
                            onClick={() => paginate(1)}
                            disabled={currentStep === recipe.steps.length - 1}
                        >
                            <IconChevronRight />
                        </Button>
                    </ButtonGroup>
                </div>
            </div>
        </motion.div>
    );
}
