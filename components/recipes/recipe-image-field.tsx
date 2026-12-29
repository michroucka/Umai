import { Field, FieldError } from "@/components/ui/field";
import { Control, Controller, UseFormGetValues, UseFormSetValue, useFormState, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { IconCamera, IconSearch, IconTrash } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { searchImages } from "@/lib/actions/search-images";
import { DragEvent, useEffect, useMemo, useRef, useState } from "react";
import { RecipeFormValues } from "@/components/recipes/recipe-form";
import { cn } from "@/lib/utils";

function imageFileFromDrop(event: DragEvent) {
    const file = event.dataTransfer.files[0];
    return file?.type.startsWith("image/") ? file : null;
}

export function RecipeImageField({
    control,
    setValue,
    getValues,
}: {
    control: Control<RecipeFormValues>;
    setValue: UseFormSetValue<RecipeFormValues>;
    getValues: UseFormGetValues<RecipeFormValues>;
}) {
    const [searchResults, setSearchResults] = useState<{ id: number; src: { medium: string } }[]>([]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const imgWatch = useWatch({ control: control, name: "image" });
    const { errors } = useFormState({ control, name: "image" });

    const objectUrl = useMemo(() => {
        return imgWatch instanceof File ? URL.createObjectURL(imgWatch) : null;
    }, [imgWatch]);

    const previewUrl = objectUrl ?? (typeof imgWatch === "string" ? imgWatch : null);

    useEffect(() => {
        return () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [objectUrl]);

    function removePhoto() {
        setValue("image", undefined);
        // Lets the same file be picked again; the input would not fire change otherwise.
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    return (
        <Field data-invalid={!!errors.image} className="gap-3">
            <Controller
                name="image"
                control={control}
                render={({ field: { onChange, ref, name, onBlur } }) => (
                    <div
                        className="flex items-center gap-3 min-[360px]:gap-4"
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingOver(true);
                        }}
                        onDragLeave={() => setIsDraggingOver(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setIsDraggingOver(false);
                            const droppedFile = imageFileFromDrop(e);
                            if (droppedFile) onChange(droppedFile);
                        }}
                    >
                        <input
                            type="file"
                            id="image"
                            name={name}
                            accept="image/*"
                            aria-label="Fotka receptu"
                            tabIndex={-1}
                            onBlur={onBlur}
                            ref={(e) => {
                                ref(e);
                                fileInputRef.current = e;
                            }}
                            className="sr-only"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onChange(file);
                            }}
                        />
                        <label
                            htmlFor="image"
                            className={cn(
                                "grid size-[min(7.375rem,28vw)] shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full bg-field md:size-40",
                                isDraggingOver && "outline-3 outline-offset-3 outline-leaf",
                                errors.image && "outline-3 outline-destructive",
                            )}
                        >
                            {previewUrl != null ? (
                                // eslint-disable-next-line @next/next/no-img-element -- blob: previews and remote URLs from search or import; the /_next/image optimizer cannot fetch either
                                <img
                                    data-slot="recipe-photo-preview"
                                    src={previewUrl}
                                    alt=""
                                    className="size-full object-cover"
                                />
                            ) : (
                                <IconCamera className="size-10 text-leaf" />
                            )}
                        </label>
                        <div className="flex min-w-0 flex-col items-start gap-2">
                            <div className="flex flex-wrap items-center gap-1">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    className="px-4.5"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <IconCamera />
                                    {previewUrl != null ? "Změnit fotku" : "Přidat fotku"}
                                </Button>
                                {previewUrl != null && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Odebrat fotku"
                                        onClick={removePhoto}
                                    >
                                        <IconTrash />
                                    </Button>
                                )}
                            </div>
                            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button
                                        variant="field"
                                        type="button"
                                        onClick={async () => {
                                            const query = getValues("name");
                                            setSearchQuery(query);
                                            if (query !== "") {
                                                const results = await searchImages(query);
                                                setSearchResults(results);
                                            }
                                            setDialogOpen(true);
                                        }}
                                    >
                                        <IconSearch /> Hledat online
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Hledat obrázek</DialogTitle>
                                    </DialogHeader>
                                    <div className="flex gap-2">
                                        <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                                        <Button
                                            type="button"
                                            onClick={async () => {
                                                const results = await searchImages(searchQuery);
                                                setSearchResults(results);
                                            }}
                                        >
                                            <IconSearch /> Hledat
                                        </Button>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        {searchResults.map((photo) => (
                                            <button
                                                key={photo.id}
                                                type="button"
                                                onClick={() => {
                                                    setValue("image", photo.src.medium);
                                                    setDialogOpen(false);
                                                }}
                                                className="overflow-hidden rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element -- remote Pexels thumbnails; no remotePatterns are configured for the optimizer */}
                                                <img
                                                    src={photo.src.medium}
                                                    alt=""
                                                    className="aspect-square w-full object-cover"
                                                />
                                            </button>
                                        ))}
                                    </div>
                                </DialogContent>
                            </Dialog>
                            <p className="hidden md:block">Obrázek do 10 MB, můžeš ho sem i přetáhnout.</p>
                        </div>
                    </div>
                )}
            />
            {errors.image && <FieldError errors={[errors.image]} />}
            {/* TODO: allow pasting an image URL (e.g. from Google Images) instead of uploading
                - Data layer already supports it: the form schema accepts a string, saveImage()
                  passes strings through and <img> needs no remotePatterns. Only UI is missing
                  (a third button / input that calls setValue("image", url)).
                - Hotlinked images can break later: Google Images thumbnails (encrypted-tbn*)
                  expire and some sites block hotlinking. Consider downloading the URL in
                  saveImage() on save and storing it locally like an upload; validate the
                  content-type / size and reuse isPrivateHost() from import-recipe.ts. */}
        </Field>
    );
}
