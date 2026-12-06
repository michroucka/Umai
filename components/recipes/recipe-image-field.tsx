import { Field, FieldError } from "@/components/ui/field";
import { Control, Controller, UseFormGetValues, UseFormSetValue, useFormState, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { IconCamera, IconPhotoEdit, IconSearch, IconTrash } from "@tabler/icons-react";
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
                        className="relative"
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
                            tabIndex={previewUrl ? -1 : undefined}
                            onBlur={onBlur}
                            ref={(e) => {
                                ref(e);
                                fileInputRef.current = e;
                            }}
                            className="peer sr-only"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onChange(file);
                            }}
                        />
                        {previewUrl != null ? (
                            <div className="relative aspect-4/3 overflow-hidden rounded-card shadow-photo md:aspect-16/10">
                                {/* eslint-disable-next-line @next/next/no-img-element -- blob: previews and remote URLs from search or import; the /_next/image optimizer cannot fetch either */}
                                <img
                                    data-slot="recipe-photo-preview"
                                    src={previewUrl}
                                    alt=""
                                    className="size-full object-cover"
                                />
                                <div className="absolute top-3 right-3 flex gap-2">
                                    <Button
                                        type="button"
                                        variant="glass"
                                        size="icon"
                                        aria-label="Změnit fotku"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <IconPhotoEdit />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="glass"
                                        size="icon"
                                        aria-label="Odebrat fotku"
                                        onClick={removePhoto}
                                    >
                                        <IconTrash />
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <label
                                htmlFor="image"
                                className={cn(
                                    "flex aspect-4/3 cursor-pointer flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line px-6 text-center transition-colors duration-200 ease-smooth hover:border-nori-light hover:bg-nori-light/5 peer-focus-visible:border-nori-light peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 md:aspect-16/10",
                                    isDraggingOver && "border-nori-light bg-nori-light/10",
                                    errors.image && "border-danger",
                                )}
                            >
                                <span className="flex size-14 items-center justify-center rounded-full bg-slate text-nori-light">
                                    <IconCamera className="size-7" />
                                </span>
                                <span className="font-bold text-rice">
                                    <span className="md:hidden">Vyfoť nebo vyber fotku</span>
                                    <span className="hidden md:inline">Přetáhni fotku sem nebo ji vyber</span>
                                </span>
                                <span className="text-sm text-rice-dim">Obrázek do 10 MB</span>
                            </label>
                        )}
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
            <div>
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                    <DialogTrigger asChild>
                        <Button
                            variant="slate"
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
                                    className="overflow-hidden rounded-md border hover:ring-2 hover:ring-primary transition"
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element -- remote Pexels thumbnails; no remotePatterns are configured for the optimizer */}
                                    <img src={photo.src.medium} alt="" className="aspect-square w-full object-cover" />
                                </button>
                            ))}
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </Field>
    );
}
