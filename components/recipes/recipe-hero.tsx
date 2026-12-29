import { IconDots, IconPencil, IconPrinter, IconShare, IconSparkles, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { type RefObject, useEffect, useRef, useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { FavoriteButton } from "@/components/recipes/favorite-button";
import { useHomeListHref } from "@/components/recipes/home-list-href";
import { RecipeHeading } from "@/components/recipes/recipe-heading";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { UmaiBowl } from "@/components/recipes/umai-bowl";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsScrolledUnder } from "@/hooks/use-is-scrolled-under";
import {
    PHOTO_ACTIONS_MORPH_NAME,
    PHOTO_MORPH_MS,
    PHOTO_MORPH_NAME,
    endPhotoMorph,
    isPhotoMorphing,
} from "@/lib/recipes/photo-morph";
import type { RecipeWithDetails } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The green top of the detail: the button bar, the photo bleeding off the right edge and the name around it. */
export function RecipeHero({
    recipe,
    sheetTopRef,
    printHref,
    onShare,
    onDelete,
}: {
    recipe: RecipeWithDetails;
    sheetTopRef: RefObject<HTMLElement | null>;
    printHref: string;
    onShare: () => void;
    onDelete: () => void;
}) {
    const { id, image, name, favorite } = recipe;
    const homeListHref = useHomeListHref();
    const barRef = useRef<HTMLDivElement>(null);
    const isOverSheet = useIsScrolledUnder(sheetTopRef, barRef);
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
        <>
            <div
                ref={barRef}
                className={cn(heroBarClass, isOverSheet && "surface-sheet")}
                style={isMorphTarget ? { viewTransitionName: PHOTO_ACTIONS_MORPH_NAME } : undefined}
            >
                <BackLink href={homeListHref} />
                <p aria-hidden className="min-w-0 flex-1 truncate text-center text-[1.1rem] font-bold lg:hidden">
                    {isOverSheet && name}
                </p>
                <FavoriteButton recipeId={id} favorite={favorite} />
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="secondary" size="icon-lg" aria-label="Další možnosti">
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
            <div className={heroBodyClass}>
                <HeroPhoto image={image} recipeId={id} isMorphTarget={isMorphTarget} />
                <RecipeHeading recipe={recipe} />
            </div>
        </>
    );
}

export const heroBarClass =
    "sticky top-(--status-bar-strip) z-20 -mx-(--page-x) flex items-center gap-2.5 px-4.5 pt-4.5 pb-2.5 transition-colors duration-200 lg:static lg:px-(--page-x) lg:pt-7.5";

export const heroBodyClass = "flow-root min-h-64 pb-6 lg:min-h-52";

/**
 * Floats right with `shape-outside`, so a long name wraps around the circle instead of running over the photo.
 * Without a photo the logo's bowl stands there on the green.
 */
export function HeroPhoto({
    image,
    recipeId,
    isMorphTarget,
}: {
    image: string | null;
    recipeId: number;
    isMorphTarget: boolean;
}) {
    const morphStyle = isMorphTarget ? { viewTransitionName: PHOTO_MORPH_NAME } : undefined;

    if (!image) {
        return (
            <div style={morphStyle} className="float-right mt-3 ml-3 lg:mr-10">
                <UmaiBowl className="h-29.5 w-auto lg:h-52" />
            </div>
        );
    }

    return (
        <div
            style={morphStyle}
            className="float-right -mr-[calc(var(--page-x)+22.5vw)] ml-3 size-[min(64vw,20rem)] overflow-hidden rounded-full [shape-outside:circle(50%)_border-box] md:-mr-[calc(var(--page-x)+3rem)] lg:-mt-40 lg:-mb-12 lg:size-100"
        >
            <RecipePhoto src={image} id={recipeId} size="full" priority />
        </div>
    );
}
