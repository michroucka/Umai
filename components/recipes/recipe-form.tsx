"use client";

import { useId, useRef, type ReactNode } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { IconX } from "@tabler/icons-react";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useForm, Controller } from "react-hook-form";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { createRecipe } from "@/lib/actions/create-recipe";
import { actionBarClass } from "@/components/recipes/recipe-cook-bar";
import { RecipeImageField } from "@/components/recipes/recipe-image-field";
import { RecipeIngredientsField } from "@/components/recipes/recipe-ingredients-field";
import { RecipeStepsField } from "@/components/recipes/recipe-steps-field";
import { RecipeTagsField } from "@/components/recipes/recipe-tags-field";
import { withTags } from "@/lib/recipes/tag-names";
import { RecipeWithDetails } from "@/lib/types";
import { cn, parseHoursMinutes } from "@/lib/utils";
import { updateRecipe } from "@/lib/actions/update-recipe";
import type { ImportedRecipe } from "@/lib/import/claude-import";
import { PortionStepper } from "@/components/recipes/portion-stepper";
import { MAX_PORTIONS, MIN_PORTIONS } from "@/lib/recipes/portions";
import { normalizeAmountMax } from "@/lib/recipes/amount-range";
import { isValidSourceUrlInput } from "@/lib/recipes/source-link";

export type RecipeFormValues = z.input<typeof recipeSchema>;

function normalizeDecimalInput(value: unknown) {
    const normalized = typeof value === "string" ? value.replace(",", ".") : value;
    return normalized === "" ? undefined : normalized;
}

const recipeSchema = z.object({
    name: z.string().min(1, "Název je povinný"),
    portions: z.number().min(1),
    hours: z.number().min(0),
    minutes: z.number().min(0).max(59),
    image: z
        .union([
            z
                .instanceof(File)
                .refine((file) => file.size <= 10 * 1024 * 1024, "Obrázek je příliš velký (maximálně 10 MB)"),
            z.string(),
        ])
        .optional(),

    ingredients: z
        .array(
            z
                .object({
                    name: z.string(),
                    note: z.string().optional(),
                    amount: z.preprocess(normalizeDecimalInput, z.coerce.number().min(0.1).optional()),
                    amountMax: z.preprocess(normalizeDecimalInput, z.coerce.number().min(0.1).optional()),
                    unit: z.string(),
                })
                .refine((ing) => ing.name === "" || ing.unit !== "", {
                    message: "Jednotka je povinná",
                    path: ["unit"],
                })
                .refine(
                    (ing) =>
                        ing.name === "" || ing.amountMax === undefined || (!!ing.amount && ing.amountMax > ing.amount),
                    { message: "Musí být víc než množství", path: ["amountMax"] },
                ),
        )
        .refine((list) => list.slice(0, -1).some((i) => i.name.trim() !== ""), {
            message: "Přidej alespoň jednu ingredienci",
        }),

    steps: z
        .array(
            z.object({
                content: z.string(),
            }),
        )
        .refine((list) => list.some((s) => s.content.trim() !== ""), { message: "Přidej alespoň jeden krok" }),

    tags: z.array(z.string()),
    sourceUrl: z.string().refine(isValidSourceUrlInput, "Zadej celý odkaz začínající https://"),
});

function mapToFormValues(recipe: RecipeWithDetails) {
    const prepTime = recipe.prepTime ? parseHoursMinutes(recipe.prepTime) : { hours: 0, minutes: 0 };

    return {
        name: recipe.name,
        hours: prepTime.hours,
        minutes: prepTime.minutes,
        image: recipe.image ?? undefined,
        portions: recipe.portions,

        ingredients: [
            ...recipe.ingredients.map(({ name, note, amount, amountMax, unit }) => ({
                name,
                note: note ?? undefined,
                amount: amount ?? undefined,
                amountMax: amountMax ?? undefined,
                unit,
            })),
            { name: "", note: undefined, amount: undefined, amountMax: undefined, unit: "" },
        ],
        steps: recipe.steps.map(({ content }) => ({ content })),
        tags: recipe.tags,
        sourceUrl: recipe.sourceUrl ?? "",
    };
}

function mapImportedToFormValues(recipe: ImportedRecipe, sourceUrl: string | null): RecipeFormValues {
    const prepTime = recipe.prepTimeMinutes
        ? parseHoursMinutes(Math.round(recipe.prepTimeMinutes))
        : { hours: 0, minutes: 0 };
    const steps = recipe.steps.filter((s) => s.trim() !== "").map((content) => ({ content }));

    return {
        name: recipe.name,
        hours: prepTime.hours,
        minutes: prepTime.minutes,
        image: recipe.imageUrl ?? undefined,
        portions: Math.max(1, Math.round(recipe.portions)),

        ingredients: [
            ...recipe.ingredients.map(({ name, note, amount, amountMax, unit }) => ({
                name,
                note: note ?? undefined,
                amount: amount || undefined,
                amountMax: normalizeAmountMax(amount, amountMax) ?? undefined,
                unit,
            })),
            { name: "", note: undefined, amount: undefined, amountMax: undefined, unit: "" },
        ],
        steps: steps.length > 0 ? steps : [{ content: "" }],
        tags: recipe.tags,
        sourceUrl: sourceUrl ?? "",
    };
}

const emptyFormValues: RecipeFormValues = {
    name: "",
    portions: 2,
    hours: 0,
    minutes: 0,
    ingredients: [{ name: "", unit: "", amount: undefined, amountMax: undefined }],
    steps: [{ content: "" }],
    tags: [],
    sourceUrl: "",
};

const fieldLabelClass = "mb-2";
const numberInputClass =
    "h-full w-full min-w-0 bg-transparent pl-4 font-display text-[1.2rem] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none";

// A link cannot be disabled, so while saving the edit page's link becomes a disabled button.
function CancelButton({
    onCancel,
    recipeId,
    disabled,
}: {
    onCancel?: () => void;
    recipeId?: number;
    disabled: boolean;
}) {
    if (onCancel || disabled) {
        return (
            <Button
                variant="secondary"
                size="icon-main"
                type="button"
                aria-label="Zrušit"
                onClick={onCancel}
                disabled={disabled}
            >
                <IconX />
            </Button>
        );
    }
    return (
        <Button variant="secondary" size="icon-main" asChild>
            <Link href={`/recipes/${recipeId}`} aria-label="Zrušit">
                <IconX />
            </Link>
        </Button>
    );
}

function SaveBar({
    isSaving,
    saveError,
    onCancel,
    recipeId,
}: {
    isSaving: boolean;
    saveError?: string;
    onCancel?: () => void;
    recipeId?: number;
}) {
    return (
        <div className={cn(actionBarClass, "flex-wrap")}>
            {saveError && (
                <p role="alert" className="basis-full font-semibold text-destructive">
                    {saveError}
                </p>
            )}
            <CancelButton onCancel={onCancel} recipeId={recipeId} disabled={isSaving} />
            <Button type="submit" size="main" disabled={isSaving} className="flex-1">
                {isSaving ? (
                    <>
                        <Spinner aria-hidden className="size-6" /> Ukládám…
                    </>
                ) : (
                    "Uložit"
                )}
            </Button>
        </div>
    );
}

type RecipeFormProps = { existingTags: string[] } & (
    | { defaultRecipe: RecipeWithDetails; importedRecipe?: never; importedSourceUrl?: never; onCancel?: never }
    | {
          defaultRecipe: null;
          importedRecipe: ImportedRecipe | null;
          importedSourceUrl?: string | null;
          onCancel: () => void;
      }
);

export function RecipeForm({
    defaultRecipe,
    importedRecipe,
    importedSourceUrl = null,
    onCancel,
    existingTags,
}: RecipeFormProps) {
    // Text typed into the tag input but not yet added with Enter or a comma still counts on save.
    const tagInputRef = useRef<HTMLInputElement>(null);
    const tagsLabelId = useId();
    const form = useForm<z.input<typeof recipeSchema>, unknown, z.output<typeof recipeSchema>>({
        resolver: zodResolver(recipeSchema),
        defaultValues: defaultRecipe
            ? mapToFormValues(defaultRecipe)
            : importedRecipe
              ? mapImportedToFormValues(importedRecipe, importedSourceUrl)
              : emptyFormValues,
    });

    async function onSubmit(data: z.output<typeof recipeSchema>) {
        const formData = new FormData();
        formData.append("name", data.name);
        formData.append("portions", String(data.portions));
        formData.append("hours", String(data.hours));
        formData.append("minutes", String(data.minutes));
        if (data.image) formData.append("image", data.image);

        formData.append("ingredients", JSON.stringify(data.ingredients));
        formData.append("steps", JSON.stringify(data.steps));
        const pendingTag = tagInputRef.current?.value ?? "";
        formData.append("tags", JSON.stringify(withTags(data.tags, [pendingTag], existingTags)));
        // A new recipe sends the imported link unseen; the edit form shows the field, and an empty one clears the link.
        formData.append("sourceUrl", data.sourceUrl);

        try {
            if (defaultRecipe) {
                await updateRecipe(defaultRecipe.id, formData);
            } else {
                await createRecipe(formData);
            }
        } catch (error) {
            // A successful save redirects, which reaches the client as a rejected action that Next has to handle.
            unstable_rethrow(error);
            form.setError("root.serverError", { message: "Recept se nepodařilo uložit. Zkus to znovu." });
        }
    }

    return (
        // handleSubmit runs inside the handler, so the React Compiler lint sees that onSubmit reads tagInputRef only on submit.
        <form onSubmit={(event) => form.handleSubmit(onSubmit)(event)} className="flex flex-1 flex-col">
            <section aria-label="Základ">
                <div className="flex flex-col gap-5">
                    <RecipeImageField control={form.control} setValue={form.setValue} getValues={form.getValues} />
                    <Controller
                        name="name"
                        control={form.control}
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid} className="gap-0">
                                <FieldLabel htmlFor="name" className={fieldLabelClass}>
                                    Název receptu
                                </FieldLabel>
                                <Input {...field} id="name" aria-invalid={fieldState.invalid} />
                                {fieldState.invalid && <FieldError className="mt-2" errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />
                    <Field className="gap-0">
                        <FieldLabel htmlFor="hours" className={fieldLabelClass}>
                            Čas přípravy
                        </FieldLabel>
                        <div className="flex gap-3">
                            <Controller
                                name="hours"
                                control={form.control}
                                render={({ field, fieldState }) => (
                                    <NumberWithUnit unit="h">
                                        <input
                                            {...field}
                                            id="hours"
                                            type="number"
                                            onChange={(e) => field.onChange(Number(e.target.value))}
                                            min={0}
                                            max={99}
                                            className={numberInputClass}
                                            aria-invalid={fieldState.invalid}
                                            onFocus={(e) => e.target.select()}
                                        />
                                    </NumberWithUnit>
                                )}
                            />
                            <Controller
                                name="minutes"
                                control={form.control}
                                render={({ field, fieldState }) => (
                                    <NumberWithUnit unit="min">
                                        <input
                                            {...field}
                                            type="number"
                                            value={field.value}
                                            onChange={(e) => {
                                                const val = Number(e.target.value);
                                                const currentHours = form.getValues("hours");
                                                if (val < 0) {
                                                    if (currentHours == 0) return;
                                                    form.setValue("hours", currentHours - 1);
                                                    field.onChange(59);
                                                } else if (val >= 60) {
                                                    form.setValue("hours", currentHours + Math.floor(val / 60));
                                                    field.onChange(val % 60);
                                                } else {
                                                    field.onChange(val);
                                                }
                                            }}
                                            aria-label="Minuty"
                                            className={numberInputClass}
                                            aria-invalid={fieldState.invalid}
                                            onFocus={(e) => e.target.select()}
                                        />
                                    </NumberWithUnit>
                                )}
                            />
                        </div>
                        {(form.formState.errors.hours || form.formState.errors.minutes) && (
                            <FieldError
                                className="mt-2"
                                errors={[form.formState.errors.hours, form.formState.errors.minutes]}
                            />
                        )}
                    </Field>
                    <Controller
                        name="portions"
                        control={form.control}
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid} aria-labelledby="portions-label" className="gap-2">
                                <div className="flex items-center justify-between gap-3">
                                    <span id="portions-label" className="text-[1.1rem] font-bold">
                                        Počet porcí
                                    </span>
                                    <PortionStepper
                                        value={field.value}
                                        onChange={(portions) =>
                                            field.onChange(Math.min(MAX_PORTIONS, Math.max(MIN_PORTIONS, portions)))
                                        }
                                    />
                                </div>
                                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                            </Field>
                        )}
                    />
                    <Controller
                        name="tags"
                        control={form.control}
                        render={({ field }) => (
                            <Field aria-labelledby={tagsLabelId} className="gap-0">
                                <span id={tagsLabelId} className={cn(fieldLabelClass, "block font-bold")}>
                                    Štítky
                                </span>
                                <RecipeTagsField
                                    value={field.value}
                                    onChange={field.onChange}
                                    suggestions={existingTags}
                                    inputRef={tagInputRef}
                                />
                            </Field>
                        )}
                    />
                    {defaultRecipe && (
                        <Controller
                            name="sourceUrl"
                            control={form.control}
                            render={({ field, fieldState }) => (
                                <Field data-invalid={fieldState.invalid} className="gap-0">
                                    <FieldLabel htmlFor="sourceUrl" className={fieldLabelClass}>
                                        Odkaz na zdroj
                                    </FieldLabel>
                                    <Input
                                        {...field}
                                        id="sourceUrl"
                                        type="text"
                                        inputMode="url"
                                        autoComplete="off"
                                        placeholder="https://…"
                                        aria-invalid={fieldState.invalid}
                                    />
                                    {fieldState.invalid && <FieldError className="mt-2" errors={[fieldState.error]} />}
                                </Field>
                            )}
                        />
                    )}
                </div>
            </section>

            <FormSection title="Suroviny">
                <RecipeIngredientsField
                    control={form.control}
                    getValues={form.getValues}
                    errors={form.formState.errors}
                    trigger={form.trigger}
                    isSubmitted={form.formState.isSubmitted}
                />
            </FormSection>

            <FormSection title="Postup">
                <RecipeStepsField control={form.control} errors={form.formState.errors} trigger={form.trigger} />
            </FormSection>

            <SaveBar
                isSaving={form.formState.isSubmitting}
                saveError={form.formState.errors.root?.serverError?.message}
                onCancel={onCancel}
                recipeId={defaultRecipe?.id}
            />
        </form>
    );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section>
            <h2 className="mt-9 mb-4 text-[1.55rem] leading-tight font-extrabold">{title}</h2>
            {children}
        </section>
    );
}

function NumberWithUnit({ unit, children }: { unit: string; children: ReactNode }) {
    return (
        <span className="flex h-13.5 flex-1 items-center gap-2 rounded-2xl border-2 border-transparent bg-field pr-4 transition-colors md:max-w-40 focus-within:border-leaf has-aria-invalid:border-destructive">
            {children}
            <span aria-hidden className="font-semibold">
                {unit}
            </span>
        </span>
    );
}
