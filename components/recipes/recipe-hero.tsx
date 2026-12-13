import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { Button } from "@/components/ui/button";
import {
    IconChevronLeft,
    IconDots,
    IconPencil,
    IconPrinter,
    IconShare,
    IconSparkles,
    IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
    PHOTO_ACTIONS_MORPH_NAME,
    PHOTO_MORPH_MS,
    PHOTO_MORPH_NAME,
    endPhotoMorph,
    isPhotoMorphing,
} from "@/lib/recipes/photo-morph";
import { FavoriteButton } from "@/components/recipes/favorite-button";
import { useHomeListHref } from "@/components/recipes/home-list-href";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function RecipeHero({
    image,
    id,
    favorite,
    printHref,
    onShare,
    onDelete,
}: {
    image: string | null;
    id: number;
    favorite: boolean;
    printHref: string;
    onShare: () => void;
    onDelete: () => void;
}) {
    const homeListHref = useHomeListHref();
    const [isMorphTarget, setIsMorphTarget] = useState(() => isPhotoMorphing(id));

    // The name goes away after the morph, so leaving the detail later slides the photo with the page.
    useEffect(() => {
        if (!isMorphTarget) return;
        const timeout = setTimeout(() => {
            endPhotoMorph();
            setIsMorphTarget(false);
        }, PHOTO_MORPH_MS);
        return () => clearTimeout(timeout);
    }, [isMorphTarget]);

    return (
        <div className="-mx-5 md:mx-0 relative isolate">
            {/* A blurred copy of the photo glows in its own colours; box-shadow can only take one colour. */}
            <div
                aria-hidden
                className="absolute inset-0 -z-10 translate-y-1 overflow-hidden rounded-b-sheet opacity-30 blur-lg saturate-125 md:rounded-card"
            >
                <RecipePhoto src={image} id={id} size="thumb" />
            </div>
            <div
                className="aspect-square rounded-b-sheet overflow-hidden md:aspect-16/10 md:rounded-card lg:aspect-4/3"
                style={isMorphTarget ? { viewTransitionName: PHOTO_MORPH_NAME } : undefined}
            >
                <RecipePhoto src={image} id={id} size="full" priority />
            </div>
            <div
                className="absolute top-4 inset-x-4 flex justify-between z-10"
                style={isMorphTarget ? { viewTransitionName: PHOTO_ACTIONS_MORPH_NAME } : undefined}
            >
                <Button variant="glass" size="icon" asChild aria-label="Zpět">
                    <Link href={homeListHref} transitionTypes={["nav-back"]}>
                        <IconChevronLeft />
                    </Link>
                </Button>
                <div className="flex gap-2">
                    <FavoriteButton recipeId={id} favorite={favorite} />
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="glass" size="icon" aria-label="Další možnosti">
                                <IconDots />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-auto">
                            <DropdownMenuItem asChild>
                                <Link href={`/recipes/${id}/edit`}>
                                    <IconPencil />
                                    Upravit
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="whitespace-nowrap">
                                <Link href={`/recipes/${id}/upgrade`}>
                                    <IconSparkles />
                                    Vylepšit pomocí AI
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onShare}>
                                <IconShare />
                                Sdílet text
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <Link href={printHref}>
                                    <IconPrinter />
                                    Vytisknout
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                                <IconTrash />
                                Smazat
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </div>
    );
}
