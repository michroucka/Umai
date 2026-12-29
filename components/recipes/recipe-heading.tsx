import { RecipeWithDetails } from "@/lib/types";
import {
    Icon,
    IconBrandFacebook,
    IconBrandInstagram,
    IconBrandTiktok,
    IconBrandYoutube,
    IconExternalLink,
    IconWorld,
} from "@tabler/icons-react";
import { longestWordWidth } from "@/lib/recipes/longest-word-width";
import { formatLastCooked } from "@/lib/recipes/last-cooked";
import { cn, formatPrepTime } from "@/lib/utils";
import Link from "next/link";
import type { CSSProperties } from "react";
import { describeSourceLink, type SourceLink } from "@/lib/recipes/source-link";

const sourceIcons: Record<SourceLink["kind"], Icon> = {
    instagram: IconBrandInstagram,
    youtube: IconBrandYoutube,
    tiktok: IconBrandTiktok,
    facebook: IconBrandFacebook,
    web: IconWorld,
};

function SourceChip({ source }: { source: SourceLink }) {
    const SourceIcon = sourceIcons[source.kind];
    return (
        <a
            href={source.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 max-w-full items-center gap-2 rounded-full bg-field px-4 font-bold"
        >
            <SourceIcon aria-hidden className="size-5 shrink-0" />
            <span className="truncate">{source.label}</span>
            <IconExternalLink aria-hidden className="size-4 shrink-0" />
        </a>
    );
}

// Longer names get a calmer size even when their words are short.
const LONG_NAME_LENGTH = 36;

/**
 * The name shares its row with the photo, so its size follows the longest word: "Kari" can be huge, "Bramboračka"
 * has to shrink to stay unbroken beside the circle.
 */
export function RecipeHeading({ recipe }: { recipe: RecipeWithDetails }) {
    return (
        <div className="lg:pt-1">
            <h1
                style={{ "--longest-word": longestWordWidth(recipe.name) } as CSSProperties}
                className={cn(
                    "font-display wrap-break-word",
                    "text-[clamp(1.15rem,calc(48vw/var(--longest-word)),var(--name-size))] lg:text-[clamp(2rem,calc(38vw/var(--longest-word)),var(--name-size))]",
                    recipe.name.length > LONG_NAME_LENGTH
                        ? "[--name-size:1.75rem] lg:[--name-size:2.75rem]"
                        : "[--name-size:2.9rem] lg:[--name-size:4.25rem]",
                    // After the font sizes: tailwind-merge drops a line height that a font size follows.
                    "leading-[1.18]",
                )}
            >
                {recipe.name}
            </h1>
            <p className="mt-2.5 text-[1.1rem] lg:mt-4 leading-[1.35] font-semibold">
                {!!recipe.prepTime && (
                    <span className="block font-extrabold text-yuzu">{formatPrepTime(recipe.prepTime)}</span>
                )}
                {recipe.lastCookedAt && (
                    <span className="block">{formatLastCooked(recipe.lastCookedAt, new Date())}</span>
                )}
            </p>
        </div>
    );
}

/** Where the recipe came from and its tags, at the end of the sheet. */
export function RecipeLinks({ recipe }: { recipe: RecipeWithDetails }) {
    const source = describeSourceLink(recipe.sourceUrl);
    if (!source && recipe.tags.length === 0) return null;

    return (
        <div className="mt-8 flex flex-wrap items-center gap-2">
            {source && <SourceChip source={source} />}
            {recipe.tags.length > 0 && (
                <ul aria-label="Štítky" className="flex flex-wrap gap-2">
                    {recipe.tags.map((name) => (
                        <li key={name}>
                            <Link
                                href={"/?tag=" + encodeURIComponent(name)}
                                transitionTypes={["nav-back"]}
                                className="inline-flex h-11 items-center rounded-full bg-secondary px-4.5 font-bold text-secondary-foreground"
                            >
                                {name}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
