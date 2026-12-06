"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { IconFileText, IconLink, IconPencil, type Icon } from "@tabler/icons-react";
import { PageHeader } from "@/components/layout/page-header";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { FormTips, ImportTips } from "@/components/recipes/recipe-form-tips";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { importRecipe, type ImportedRecipe } from "@/lib/actions/import-recipe";
import { FORM_VIEW_PARAM } from "@/lib/recipes/form-view-param";
import { cn } from "@/lib/utils";

type ImportSource = "link" | "text";

type ImportDraft = { source: ImportSource; link: string; text: string; instructions: string };

const emptyImportDraft: ImportDraft = { source: "link", link: "", text: "", instructions: "" };

const fieldLabelClass = "block text-[.85rem] text-rice-dim mt-5.5 mb-2";
const textareaClass =
    "rounded-[14px] border-transparent bg-slate px-3.5 py-3 focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate dark:disabled:bg-slate";

export function RecipeAddFlow({ existingTags }: { existingTags: string[] }) {
    const isFormView = useSearchParams().has(FORM_VIEW_PARAM);
    const [importedRecipe, setImportedRecipe] = useState<ImportedRecipe | null>(null);
    // Kept here so going back from the form shows what was entered, ready to tweak and import again.
    const [importDraft, setImportDraft] = useState(emptyImportDraft);
    // Each import or "Ručně" remounts the form, because react-hook-form reads its default values only on mount.
    const [formKey, setFormKey] = useState(0);

    function openForm(recipe: ImportedRecipe | null) {
        setImportedRecipe(recipe);
        setFormKey((key) => key + 1);
        window.history.pushState(null, "", `?${FORM_VIEW_PARAM}`);
    }

    function backToImport() {
        window.history.pushState(null, "", window.location.pathname);
    }

    if (isFormView) {
        return (
            <RecipeEditorLayout header={<PageHeader eyebrow="Přidat" title="Nový recept" />} tips={<FormTips />}>
                <RecipeForm
                    key={formKey}
                    defaultRecipe={null}
                    importedRecipe={importedRecipe}
                    onCancel={backToImport}
                    existingTags={existingTags}
                />
            </RecipeEditorLayout>
        );
    }

    return (
        <RecipeImportView
            draft={importDraft}
            onDraftChange={setImportDraft}
            onImported={openForm}
            onManual={() => openForm(null)}
        />
    );
}

function RecipeImportView({
    draft,
    onDraftChange,
    onImported,
    onManual,
}: {
    draft: ImportDraft;
    onDraftChange: (draft: ImportDraft) => void;
    onImported: (recipe: ImportedRecipe) => void;
    onManual: () => void;
}) {
    const { source, link, text, instructions } = draft;
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const input = source === "link" ? link : text;

    function handleImport(event: React.FormEvent) {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
            const result = await importRecipe(input, instructions);
            if (result.ok) {
                onImported(result.recipe);
            } else {
                setError(result.error);
            }
        });
    }

    return (
        <RecipeEditorLayout
            header={
                <PageHeader
                    eyebrow="Nový recept"
                    title="Přidat"
                    action={
                        <Button
                            variant="slate"
                            type="button"
                            className="h-10 px-4 text-[.88rem] [&_svg:not([class*='size-'])]:size-4.5"
                            onClick={onManual}
                            disabled={isPending}
                        >
                            <IconPencil /> Ručně
                        </Button>
                    }
                />
            }
            tips={<ImportTips source={source} />}
        >
            <form onSubmit={handleImport}>
                <SourceSwitch
                    value={source}
                    onChange={(source) => onDraftChange({ ...draft, source })}
                    disabled={isPending}
                />

                {source === "link" ? (
                    <label className="block">
                        <span className={fieldLabelClass}>Odkaz na recept</span>
                        <span className="flex rounded-2xl border border-transparent bg-slate py-1.5 pr-2 pl-3.5 transition-colors focus-within:border-nori-light">
                            <input
                                type="text"
                                inputMode="url"
                                autoComplete="off"
                                placeholder="https://…"
                                value={link}
                                onChange={(event) => onDraftChange({ ...draft, link: event.target.value })}
                                disabled={isPending}
                                className="w-full min-w-0 bg-transparent py-2.5 outline-none placeholder:text-muted-foreground disabled:opacity-50"
                            />
                        </span>
                    </label>
                ) : (
                    <label className="block">
                        <span className={fieldLabelClass}>Text receptu</span>
                        <Textarea
                            placeholder="Vlož celý recept – suroviny i postup"
                            value={text}
                            onChange={(event) => onDraftChange({ ...draft, text: event.target.value })}
                            disabled={isPending}
                            className={cn(textareaClass, "min-h-45")}
                        />
                    </label>
                )}

                <label className="block">
                    <span className={fieldLabelClass}>Doplňující pokyny (nepovinné)</span>
                    <Textarea
                        placeholder="např. přepočítej na 4 porce"
                        value={instructions}
                        onChange={(event) => onDraftChange({ ...draft, instructions: event.target.value })}
                        disabled={isPending}
                        className={cn(textareaClass, "min-h-12")}
                    />
                </label>

                <Button type="submit" className="w-full mt-3" disabled={isPending || !input.trim()}>
                    {isPending ? (
                        <>
                            <Spinner className="size-5" /> Zpracovávám…
                        </>
                    ) : (
                        "Importovat"
                    )}
                </Button>
                {error && <FieldError className="mt-3">{error}</FieldError>}
            </form>
        </RecipeEditorLayout>
    );
}

const sourceOptions: { value: ImportSource; label: string; Icon: Icon }[] = [
    { value: "link", label: "Odkaz", Icon: IconLink },
    { value: "text", label: "Text", Icon: IconFileText },
];

function SourceSwitch({
    value,
    onChange,
    disabled,
}: {
    value: ImportSource;
    onChange: (value: ImportSource) => void;
    disabled: boolean;
}) {
    return (
        <div className="relative mt-4.5 flex w-full rounded-full bg-ink-deep p-0.75">
            <span
                aria-hidden
                className={cn(
                    "absolute inset-y-0.75 left-0.75 w-[calc(50%-3px)] rounded-full bg-nori-light transition-transform duration-300 ease-spring",
                    value === "text" && "translate-x-full",
                )}
            />
            {sourceOptions.map(({ value: optionValue, label, Icon }) => (
                <button
                    key={optionValue}
                    type="button"
                    aria-pressed={value === optionValue}
                    onClick={() => onChange(optionValue)}
                    disabled={disabled}
                    className="relative flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-[.9rem] font-medium text-rice-dim transition-colors aria-pressed:text-ink disabled:opacity-50"
                >
                    <Icon className="size-4" />
                    {label}
                </button>
            ))}
        </div>
    );
}
