import { useId } from "react";
import { Control, Controller, FieldErrors, useFieldArray, UseFormGetValues, UseFormTrigger } from "react-hook-form";
import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { UnitAutocomplete } from "@/components/recipes/unit-autocomplete";
import { Button } from "@/components/ui/button";
import { IconChevronDown, IconChevronUp, IconTrash } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";

const ingredientLabelClass = "text-[.85rem] font-normal text-rice-dim";
const ingredientInputClass =
    "h-auto rounded-[14px] border-transparent bg-slate px-3.5 py-3 md:text-base focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate";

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
        <FieldGroup className="gap-3">
            <AnimatePresence mode="popLayout" initial={false}>
                {fields.map((item, index) => {
                    const isFirst = index === 0;
                    const isLast = index === fields.length - 1;
                    const isSecondToLast = index === fields.length - 2;

                    return (
                        <motion.div
                            key={item.id}
                            data-trailing={isLast || undefined}
                            className="flex flex-col gap-3 rounded-card border border-line p-3.5 transition-opacity md:grid md:grid-cols-2 data-trailing:border-dashed data-trailing:opacity-70 data-trailing:focus-within:opacity-100"
                            layout
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -100 }}
                        >
                            <Field className="gap-0">
                                <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
                                    <FieldLabel
                                        htmlFor={`${baseId}-ingredient-name-${item.id}`}
                                        className={ingredientLabelClass}
                                    >
                                        {isLast ? "Nová ingredience" : "Název"}
                                    </FieldLabel>
                                    {!isLast && (
                                        <div className="flex items-center gap-1">
                                            <Button
                                                size="icon-sm"
                                                variant="ghost"
                                                type="button"
                                                className="text-rice-dim"
                                                aria-label={`Posunout ingredienci ${index + 1} nahoru`}
                                                onClick={() => move(index, index - 1)}
                                                disabled={fields.length === 1 || isLast || isFirst}
                                            >
                                                <IconChevronUp />
                                            </Button>
                                            <Button
                                                size="icon-sm"
                                                variant="ghost"
                                                type="button"
                                                className="text-rice-dim"
                                                aria-label={`Posunout ingredienci ${index + 1} dolů`}
                                                onClick={() => move(index, index + 1)}
                                                disabled={fields.length === 1 || isLast || isSecondToLast}
                                            >
                                                <IconChevronDown />
                                            </Button>
                                            <Button
                                                size="icon-sm"
                                                variant="ghost"
                                                type="button"
                                                className="text-danger hover:text-danger"
                                                aria-label={`Smazat ingredienci ${index + 1}`}
                                                onClick={() => remove(index)}
                                                disabled={fields.length === 1 || isLast}
                                            >
                                                <IconTrash />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                                <Controller
                                    name={`ingredients.${index}.name`}
                                    control={control}
                                    render={({ field, fieldState }) => (
                                        <>
                                            <Input
                                                id={`${baseId}-ingredient-name-${item.id}`}
                                                {...field}
                                                className={ingredientInputClass}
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
                            <Field className="gap-0">
                                <FieldLabel
                                    htmlFor={`${baseId}-ingredient-amount-${item.id}`}
                                    className={`${ingredientLabelClass} mb-2 md:min-h-8`}
                                >
                                    Množství
                                </FieldLabel>
                                <InputGroup className="h-auto rounded-[14px] border-transparent bg-slate has-[[data-slot=input-group-control]:focus-visible]:border-nori-light has-[[data-slot=input-group-control]:focus-visible]:ring-0 dark:bg-slate">
                                    <Controller
                                        name={`ingredients.${index}.amount`}
                                        control={control}
                                        render={({ field, fieldState }) => (
                                            <InputGroupInput
                                                id={`${baseId}-ingredient-amount-${item.id}`}
                                                type="text"
                                                inputMode="decimal"
                                                name={field.name}
                                                ref={field.ref}
                                                onBlur={field.onBlur}
                                                value={(field.value as string | number | undefined) ?? ""}
                                                onChange={(e) => {
                                                    field.onChange(e.target.value);
                                                    void trigger("ingredients");
                                                }}
                                                aria-invalid={isSubmitted && !isLast && fieldState.invalid}
                                                className="h-auto min-w-0 py-3 pl-3.5 font-bold tabular-nums md:text-base"
                                            />
                                        )}
                                    />
                                    <label
                                        htmlFor={`${baseId}-ingredient-amount-max-${item.id}`}
                                        className="shrink-0 px-1 text-[.85rem] text-rice-dim"
                                    >
                                        do
                                    </label>
                                    <Controller
                                        name={`ingredients.${index}.amountMax`}
                                        control={control}
                                        render={({ field }) => (
                                            <InputGroupInput
                                                id={`${baseId}-ingredient-amount-max-${item.id}`}
                                                type="text"
                                                inputMode="decimal"
                                                name={field.name}
                                                ref={field.ref}
                                                onBlur={field.onBlur}
                                                value={(field.value as string | number | undefined) ?? ""}
                                                onChange={(e) => {
                                                    field.onChange(e.target.value);
                                                    void trigger("ingredients");
                                                }}
                                                aria-invalid={
                                                    isSubmitted && !isLast && !!errors.ingredients?.[index]?.amountMax
                                                }
                                                className="h-auto min-w-0 py-3 pl-1 font-bold tabular-nums md:text-base"
                                            />
                                        )}
                                    />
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
                                                className="w-1/2 border-l border-line"
                                                inputClassName="h-auto py-3 md:text-base"
                                            />
                                        )}
                                    />
                                </InputGroup>
                                {isSubmitted && !isLast && errors.ingredients?.[index]?.amountMax && (
                                    <FieldError className="mt-2" errors={[errors.ingredients[index].amountMax]} />
                                )}
                                {isSubmitted && !isLast && errors.ingredients?.[index]?.unit && (
                                    <FieldError
                                        className="mt-2 w-1/2 ms-auto"
                                        errors={[errors.ingredients[index].unit]}
                                    />
                                )}
                            </Field>
                            <Field className="gap-0 md:col-span-2">
                                <FieldLabel
                                    htmlFor={`${baseId}-ingredient-note-${item.id}`}
                                    className={`${ingredientLabelClass} mb-2`}
                                >
                                    Poznámka
                                </FieldLabel>
                                <Controller
                                    name={`ingredients.${index}.note`}
                                    control={control}
                                    render={({ field }) => (
                                        <Input
                                            id={`${baseId}-ingredient-note-${item.id}`}
                                            {...field}
                                            className={ingredientInputClass}
                                        />
                                    )}
                                />
                            </Field>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
            {errors.ingredients?.root && <FieldError errors={[errors.ingredients.root]} />}
        </FieldGroup>
    );
}
