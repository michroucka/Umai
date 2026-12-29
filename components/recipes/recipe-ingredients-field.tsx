import { useId } from "react";
import { Control, Controller, FieldErrors, useFieldArray, UseFormGetValues, UseFormTrigger } from "react-hook-form";
import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { UnitAutocomplete } from "@/components/recipes/unit-autocomplete";
import { Button } from "@/components/ui/button";
import { IconChevronDown, IconChevronUp, IconTrash } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";

const compactInputClass = "h-12";
const amountInputClass = "h-12 px-1.5 text-center font-extrabold";
// The placeholders name the fields on screen, the hidden labels do it for screen readers.
const hiddenLabelClass = "sr-only";

export function RecipeIngredientsField({
    control,
    getValues,
    errors,
    trigger,
    isSubmitted,
}: {
    control: Control<RecipeFormValues>;
    getValues: UseFormGetValues<RecipeFormValues>;
    errors: FieldErrors<RecipeFormValues>;
    trigger: UseFormTrigger<RecipeFormValues>;
    isSubmitted: boolean;
}) {
    const { fields, append, remove, move } = useFieldArray({ control, name: "ingredients" });
    const baseId = useId();

    return (
        <FieldGroup className="gap-6">
            <AnimatePresence mode="popLayout" initial={false}>
                {fields.map((item, index) => {
                    const isFirst = index === 0;
                    const isLast = index === fields.length - 1;
                    const isSecondToLast = index === fields.length - 2;

                    return (
                        <motion.div
                            key={item.id}
                            data-trailing={isLast || undefined}
                            className="flex flex-col gap-2 transition-opacity data-trailing:opacity-70 data-trailing:focus-within:opacity-100"
                            layout
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -100 }}
                        >
                            <div className="flex items-start gap-1">
                                <Field className="min-w-0 flex-1 gap-0">
                                    <FieldLabel
                                        htmlFor={`${baseId}-ingredient-name-${index}`}
                                        className={hiddenLabelClass}
                                    >
                                        {isLast ? "Nová ingredience" : "Název"}
                                    </FieldLabel>
                                    <Controller
                                        name={`ingredients.${index}.name`}
                                        control={control}
                                        render={({ field, fieldState }) => (
                                            <>
                                                <Input
                                                    id={`${baseId}-ingredient-name-${index}`}
                                                    {...field}
                                                    placeholder={isLast ? "Nová ingredience" : "Název"}
                                                    aria-invalid={isSubmitted && !isLast && fieldState.invalid}
                                                    onChange={(e) => {
                                                        const wasEmpty = field.value === "";
                                                        const newValue = e.target.value;
                                                        field.onChange(e);

                                                        if (wasEmpty && newValue !== "" && isLast) {
                                                            append(
                                                                {
                                                                    name: "",
                                                                    unit: "",
                                                                    amount: undefined,
                                                                    amountMax: undefined,
                                                                },
                                                                { shouldFocus: false },
                                                            );
                                                        }

                                                        if (!wasEmpty && newValue === "" && isSecondToLast) {
                                                            const lastName = getValues(
                                                                `ingredients.${fields.length - 1}.name`,
                                                            );
                                                            if (lastName === "") {
                                                                remove(fields.length - 1);
                                                            }
                                                        }

                                                        void trigger("ingredients");
                                                    }}
                                                />
                                                {isSubmitted && !isLast && fieldState.invalid && (
                                                    <FieldError className="mt-2" errors={[fieldState.error]} />
                                                )}
                                            </>
                                        )}
                                    />
                                </Field>
                                {!isLast && (
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        type="button"
                                        className="-mr-2.5 mt-1.5"
                                        aria-label={`Smazat ingredienci ${index + 1}`}
                                        onClick={() => remove(index)}
                                        disabled={fields.length === 1}
                                    >
                                        <IconTrash />
                                    </Button>
                                )}
                            </div>
                            <Field className="gap-0">
                                <div className="grid grid-cols-[4.25rem_4.25rem_minmax(0,1fr)] gap-2">
                                    <div>
                                        <FieldLabel
                                            htmlFor={`${baseId}-ingredient-amount-${index}`}
                                            className={hiddenLabelClass}
                                        >
                                            Množství
                                        </FieldLabel>
                                        <Controller
                                            name={`ingredients.${index}.amount`}
                                            control={control}
                                            render={({ field, fieldState }) => (
                                                <Input
                                                    id={`${baseId}-ingredient-amount-${index}`}
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="kolik"
                                                    name={field.name}
                                                    ref={field.ref}
                                                    onBlur={field.onBlur}
                                                    value={(field.value as string | number | undefined) ?? ""}
                                                    onChange={(e) => {
                                                        field.onChange(e.target.value);
                                                        void trigger("ingredients");
                                                    }}
                                                    aria-invalid={isSubmitted && !isLast && fieldState.invalid}
                                                    className={amountInputClass}
                                                />
                                            )}
                                        />
                                    </div>
                                    <div>
                                        <label
                                            htmlFor={`${baseId}-ingredient-amount-max-${index}`}
                                            className={hiddenLabelClass}
                                        >
                                            do
                                        </label>
                                        <Controller
                                            name={`ingredients.${index}.amountMax`}
                                            control={control}
                                            render={({ field }) => (
                                                <Input
                                                    id={`${baseId}-ingredient-amount-max-${index}`}
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="do"
                                                    name={field.name}
                                                    ref={field.ref}
                                                    onBlur={field.onBlur}
                                                    value={(field.value as string | number | undefined) ?? ""}
                                                    onChange={(e) => {
                                                        field.onChange(e.target.value);
                                                        void trigger("ingredients");
                                                    }}
                                                    aria-invalid={
                                                        isSubmitted &&
                                                        !isLast &&
                                                        !!errors.ingredients?.[index]?.amountMax
                                                    }
                                                    className={amountInputClass}
                                                />
                                            )}
                                        />
                                    </div>
                                    <Controller
                                        name={`ingredients.${index}.unit`}
                                        control={control}
                                        render={({ field, fieldState }) => (
                                            <UnitAutocomplete
                                                value={field.value}
                                                onValueChange={(value) => {
                                                    field.onChange(value);
                                                    void trigger("ingredients");
                                                }}
                                                onBlur={field.onBlur}
                                                invalid={isSubmitted && !isLast && fieldState.invalid}
                                                className="flex h-12 items-center rounded-2xl border-2 border-transparent bg-field transition-colors focus-within:border-leaf has-aria-invalid:border-destructive"
                                                inputClassName="h-full"
                                            />
                                        )}
                                    />
                                </div>
                                {isSubmitted && !isLast && errors.ingredients?.[index]?.amountMax && (
                                    <FieldError className="mt-2" errors={[errors.ingredients[index].amountMax]} />
                                )}
                                {isSubmitted && !isLast && errors.ingredients?.[index]?.unit && (
                                    <FieldError className="mt-2 pl-38" errors={[errors.ingredients[index].unit]} />
                                )}
                            </Field>
                            <div className="flex items-center gap-1">
                                <Field className="min-w-0 flex-1 gap-0">
                                    <FieldLabel
                                        htmlFor={`${baseId}-ingredient-note-${index}`}
                                        className={hiddenLabelClass}
                                    >
                                        Poznámka
                                    </FieldLabel>
                                    <Controller
                                        name={`ingredients.${index}.note`}
                                        control={control}
                                        render={({ field }) => (
                                            <Input
                                                id={`${baseId}-ingredient-note-${index}`}
                                                {...field}
                                                placeholder="Poznámka"
                                                className={compactInputClass}
                                            />
                                        )}
                                    />
                                </Field>
                                {!isLast && (
                                    <div className="-mr-2.5 flex">
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            type="button"
                                            aria-label={`Posunout ingredienci ${index + 1} nahoru`}
                                            onClick={() => move(index, index - 1)}
                                            disabled={fields.length === 1 || isFirst}
                                        >
                                            <IconChevronUp />
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            type="button"
                                            aria-label={`Posunout ingredienci ${index + 1} dolů`}
                                            onClick={() => move(index, index + 1)}
                                            disabled={fields.length === 1 || isSecondToLast}
                                        >
                                            <IconChevronDown />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
            {errors.ingredients?.root && <FieldError errors={[errors.ingredients.root]} />}
        </FieldGroup>
    );
}
