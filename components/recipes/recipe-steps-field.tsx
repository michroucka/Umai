import { useId } from "react";
import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { Control, Controller, FieldErrors, useFieldArray, UseFormTrigger } from "react-hook-form";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { IconChevronDown, IconChevronUp, IconPlus, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "motion/react";

export function RecipeStepsField({
    control,
    errors,
    trigger,
}: {
    control: Control<RecipeFormValues>;
    errors: FieldErrors<RecipeFormValues>;
    trigger: UseFormTrigger<RecipeFormValues>;
}) {
    const { fields, append, remove, move } = useFieldArray({ control, name: "steps" });
    const baseId = useId();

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
                            className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-2"
                        >
                            <FieldLabel
                                className="pt-1 font-display text-[2.1rem] leading-[1.25] text-leaf"
                                htmlFor={`${baseId}-step-${index}`}
                            >
                                {index + 1}
                            </FieldLabel>
                            <Controller
                                name={`steps.${index}.content`}
                                control={control}
                                render={({ field, fieldState }) => (
                                    <div className="flex min-w-0 flex-col self-stretch">
                                        <Textarea
                                            id={`${baseId}-step-${index}`}
                                            {...field}
                                            className="flex-1"
                                            aria-invalid={fieldState.invalid}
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
                            <div className="-mr-2.5 flex flex-col pt-1.5">
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    type="button"
                                    aria-label={`Smazat krok ${index + 1}`}
                                    onClick={() => remove(index)}
                                    disabled={fields.length === 1}
                                >
                                    <IconTrash />
                                </Button>
                                {fields.length > 1 && (
                                    <>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            type="button"
                                            aria-label={`Posunout krok ${index + 1} nahoru`}
                                            onClick={() => move(index, index - 1)}
                                            disabled={index === 0}
                                        >
                                            <IconChevronUp />
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            type="button"
                                            aria-label={`Posunout krok ${index + 1} dolů`}
                                            onClick={() => move(index, index + 1)}
                                            disabled={index === fields.length - 1}
                                        >
                                            <IconChevronDown />
                                        </Button>
                                    </>
                                )}
                            </div>
                        </Field>
                    </motion.div>
                ))}
            </AnimatePresence>
            <Button type="button" variant="secondary" className="self-start" onClick={() => append({ content: "" })}>
                <IconPlus /> Přidat krok
            </Button>
            {errors.steps?.root && <FieldError errors={[errors.steps.root]} />}
            <p className="text-base">Množství jako {"{500 g}"} se přepočítá podle porcí.</p>
        </FieldGroup>
    );
}
