"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { IconCamera, IconFileText, IconLink, IconPencil, IconPhotoPlus, IconX, type Icon } from "@tabler/icons-react";
import { PageHeader } from "@/components/layout/page-header";
import { RecipeEditorLayout } from "@/components/recipes/recipe-editor-layout";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { FormTips, ImportTips } from "@/components/recipes/recipe-form-tips";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { importRecipe, importRecipeFromPhotos } from "@/lib/actions/import-recipe";
import type { ImportedRecipe, ImportResult } from "@/lib/import/claude-import";
import { MAX_IMPORT_PHOTOS } from "@/lib/import/import-prompt";
import { resizePhoto } from "@/lib/import/resize-photo";
import { FORM_VIEW_PARAM } from "@/lib/recipes/form-view-param";
import { cn } from "@/lib/utils";

type ImportSource = "link" | "text" | "photo";

type ImportDraft = { source: ImportSource; link: string; text: string; photos: File[]; instructions: string };

const emptyImportDraft: ImportDraft = { source: "link", link: "", text: "", photos: [], instructions: "" };

const PHOTO_READ_ERROR = "Fotku se nepodařilo načíst. Zkus ji vyfotit znovu.";
export const IMPORT_REQUEST_ERROR = "Import se nepodařilo odeslat. Zkontroluj připojení a zkus to znovu.";

const fieldLabelClass = "block text-[.85rem] text-rice-dim mt-5.5 mb-2";
const textareaClass =
    "rounded-[14px] border-transparent bg-slate px-3.5 py-3 focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate dark:disabled:bg-slate";

export function RecipeAddFlow({ existingTags }: { existingTags: string[] }) {
    const isFormView = useSearchParams().has(FORM_VIEW_PARAM);
    const [importedRecipe, setImportedRecipe] = useState<ImportedRecipe | null>(null);
    const [importedSourceUrl, setImportedSourceUrl] = useState<string | null>(null);
    // Kept here so going back from the form shows what was entered, ready to tweak and import again.
    const [importDraft, setImportDraft] = useState(emptyImportDraft);
    // Each import or "Ručně" remounts the form, because react-hook-form reads its default values only on mount.
    const [formKey, setFormKey] = useState(0);

    function openForm(recipe: ImportedRecipe | null, sourceUrl: string | null = null) {
        setImportedRecipe(recipe);
        setImportedSourceUrl(sourceUrl);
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
                    importedSourceUrl={importedSourceUrl}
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
    onImported: (recipe: ImportedRecipe, sourceUrl: string | null) => void;
    onManual: () => void;
}) {
    const { source, link, text, photos, instructions } = draft;
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const textInput = source === "link" ? link : text;
    const canImport = source === "photo" ? photos.length > 0 : textInput.trim() !== "";

    async function importFromPhotos(): Promise<ImportResult> {
        const resizedPhotos: string[] = [];
        try {
            // One at a time: several decoded full-size photos at once exceed iOS Safari's memory limit.
            for (const photo of photos) {
                resizedPhotos.push(await resizePhoto(photo));
            }
        } catch {
            return { ok: false, error: PHOTO_READ_ERROR };
        }
        return importRecipeFromPhotos(resizedPhotos, instructions);
    }

    function handleImport(event: React.FormEvent) {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
            let result: ImportResult;
            try {
                result = source === "photo" ? await importFromPhotos() : await importRecipe(textInput, instructions);
            } catch {
                // A dropped connection or a refused upload rejects the action; keep the draft instead of crashing.
                result = { ok: false, error: IMPORT_REQUEST_ERROR };
            }
            if (result.ok) {
                onImported(result.recipe, result.sourceUrl ?? null);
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
                ) : source === "text" ? (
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
                ) : (
                    <PhotoPicker
                        photos={photos}
                        onChange={(photos) => onDraftChange({ ...draft, photos })}
                        disabled={isPending}
                    />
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

                <Button type="submit" className="w-full mt-3" disabled={isPending || !canImport}>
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
    { value: "photo", label: "Fotka", Icon: IconCamera },
];

function PhotoPicker({
    photos,
    onChange,
    disabled,
}: {
    photos: File[];
    onChange: (photos: File[]) => void;
    disabled: boolean;
}) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [droppedOverLimit, setDroppedOverLimit] = useState(false);
    const isFull = photos.length >= MAX_IMPORT_PHOTOS;

    function addPhotos(pickedFiles: File[]) {
        const room = MAX_IMPORT_PHOTOS - photos.length;
        setDroppedOverLimit(pickedFiles.length > room);
        onChange([...photos, ...pickedFiles.slice(0, room)]);
    }

    function removePhoto(index: number) {
        setDroppedOverLimit(false);
        onChange(photos.filter((_, photoIndex) => photoIndex !== index));
    }

    return (
        <div>
            <div className="flex items-baseline justify-between">
                <span className={fieldLabelClass}>Fotky receptu</span>
                <span className="text-[.85rem] text-rice-dim tabular-nums">
                    {photos.length}/{MAX_IMPORT_PHOTOS}
                </span>
            </div>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                aria-label="Přidat fotky"
                disabled={disabled || isFull}
                className="hidden"
                onChange={(event) => {
                    addPhotos(Array.from(event.target.files ?? []));
                    // Lets the same files be picked again; the input would not fire change otherwise.
                    event.target.value = "";
                }}
            />
            {photos.length > 0 && (
                <div className="mb-3 grid grid-cols-4 gap-2">
                    {photos.map((photo, index) => (
                        <div key={index} className="relative aspect-square overflow-hidden rounded-xl bg-slate">
                            <PhotoThumbnail photo={photo} />
                            <Button
                                type="button"
                                variant="glass"
                                size="icon-xs"
                                aria-label={`Odebrat fotku ${index + 1}`}
                                onClick={() => removePhoto(index)}
                                disabled={disabled}
                                className="absolute top-1 right-1 rounded-full"
                            >
                                <IconX />
                            </Button>
                        </div>
                    ))}
                </div>
            )}
            {!isFull && (
                <Button
                    variant="slate"
                    type="button"
                    className="w-full"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={disabled}
                >
                    <IconPhotoPlus /> Přidat fotky
                </Button>
            )}
            {droppedOverLimit && (
                <p role="status" className="mt-2 text-[.85rem] text-rice-dim">
                    Najednou jde nahrát nejvýš {MAX_IMPORT_PHOTOS} fotek.
                </p>
            )}
        </div>
    );
}

function PhotoThumbnail({ photo }: { photo: File }) {
    // A ref callback with cleanup (React 19) creates the object URL only while the img is mounted,
    // so it is revoked on removal and on unmount, also under Strict Mode's double mount.
    const showPhoto = useCallback(
        (img: HTMLImageElement) => {
            const objectUrl = URL.createObjectURL(photo);
            img.src = objectUrl;
            return () => URL.revokeObjectURL(objectUrl);
        },
        [photo],
    );

    // eslint-disable-next-line @next/next/no-img-element -- blob: previews; the /_next/image optimizer cannot fetch them
    return <img ref={showPhoto} alt="" className="size-full object-cover" />;
}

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
                    "absolute inset-y-0.75 left-0.75 w-[calc((100%-6px)/3)] rounded-full bg-nori-light transition-transform duration-300 ease-spring",
                    value === "text" && "translate-x-full",
                    value === "photo" && "translate-x-[200%]",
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
