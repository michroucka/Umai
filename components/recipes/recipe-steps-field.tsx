import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { Control, Controller, FieldErrors, useFieldArray, UseFormTrigger } from "react-hook-form";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "motion/react";

const stepTextareaClass =
    "min-h-24 rounded-[14px] border-transparent bg-slate px-3.5 py-3 md:text-base focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate";

export function RecipeStepsField({
    control,
    errors,
    trigger,
}: {
    control: Control<RecipeFormValues>;
    errors: FieldErrors<RecipeFormValues>;
    trigger: UseFormTrigger<RecipeFormValues>;
}) {
    const { fields, append, remove } = useFieldArray({ control, name: "steps" });
    // TODO(user): one base id for the whole list (useId), see recipe-form-labels.test.tsx

    return (
        <FieldGroup className="gap-4">
            <AnimatePresence initial={false}>
                {fields.map((item, index) => (
                    <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -100 }}
                    >
                        <Field
                            orientation="horizontal"
                            className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-start gap-3"
                        >
                            <FieldLabel
                                className="pt-2 font-serif text-[1.5625rem] font-normal leading-[1.1] text-yuzu"
                                // TODO(user): point to the step textarea's id
                                htmlFor={`steps.${index}.content`}
                            >
                                {index + 1}
                            </FieldLabel>
                            <Controller
                                name={`steps.${index}.content`}
                                control={control}
                                render={({ field, fieldState }) => (
                                    <div className="min-w-0">
                                        <Textarea
                                            // TODO(user): id unique per row, stable when rows move
                                            {...field}
                                            aria-invalid={fieldState.invalid}
                                            className={stepTextareaClass}
                                            onChange={(e) => {
                                                field.onChange(e);
                                                void trigger("steps");
                                            }}
                                        />
                                        {fieldState.invalid && (
                                            <FieldError className="mt-2" errors={[fieldState.error]} />
                                        )}
                                    </div>
                                )}
                            />
                            <Button
                                size="icon-sm"
                                variant="ghost"
                                type="button"
                                aria-label={`Smazat krok ${index + 1}`}
                                className="mt-2 rounded-full text-rice-dim hover:text-danger"
                                onClick={() => remove(index)}
                                disabled={fields.length === 1}
                            >
                                <IconTrash className="size-4.5" />
                            </Button>
                        </Field>
                    </motion.div>
                ))}
            </AnimatePresence>
            <Button type="button" variant="slate" className="w-full" onClick={() => append({ content: "" })}>
                <IconPlus className="text-yuzu" /> Přidat krok
            </Button>
            {errors.steps?.root && <FieldError errors={[errors.steps.root]} />}
            <p className="text-[.85rem] text-rice-dim">Množství jako {"{500 g}"} se přepočítá podle porcí.</p>
        </FieldGroup>
    );
}
