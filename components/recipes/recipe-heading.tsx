import { RecipeWithDetails } from "@/lib/types";
import {
    Icon,
    IconBrandFacebook,
    IconBrandInstagram,
    IconBrandTiktok,
    IconBrandYoutube,
    IconClock,
    IconExternalLink,
    IconList,
    IconWorld,
} from "@tabler/icons-react";
import { formatLastCooked } from "@/lib/recipes/last-cooked";
import { formatPrepTime, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CookNotes } from "@/components/recipes/cook-notes";
import { describeSourceLink, type SourceLink } from "@/lib/recipes/source-link";

const ingredientPluralForms = { one: "surovina", few: "suroviny", other: "surovin" };

function MetaItem({ Icon, label }: { Icon: Icon; label: string }) {
    return (
        <div className="inline-flex items-center gap-1.5">
            <Icon className="size-4.5 text-nori-light" />
            <span>{label}</span>
        </div>
    );
}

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
            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate px-2.75 py-1 text-rice"
        >
            <SourceIcon aria-hidden className="size-4 shrink-0 text-nori-light" />
            <span className="truncate">{source.label}</span>
            <IconExternalLink aria-hidden className="size-3.5 shrink-0 text-rice-dim" />
        </a>
    );
}

export function RecipeHeading({ recipe }: { recipe: RecipeWithDetails }) {
    const source = describeSourceLink(recipe.sourceUrl);
    const ingredientLabel = `${recipe.ingredients.length} ${pluralize(recipe.ingredients.length, ingredientPluralForms)}`;

    return (
        <div>
            <h1 className="font-serif text-[2.441rem] leading-[1.02] mt-5.5 mb-3 text-balance lg:text-[2.441rem] lg:mt-1 xl:text-[3.2rem]">
                {recipe.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-rice-dim text-[.92rem]">
                {!!recipe.prepTime && <MetaItem Icon={IconClock} label={formatPrepTime(recipe.prepTime)} />}
                <MetaItem Icon={IconList} label={ingredientLabel} />
                {source && <SourceChip source={source} />}
            </div>
            {recipe.lastCookedAt && (
                <p className="mt-1.5 text-rice-dim text-[.92rem]">
                    {formatLastCooked(recipe.lastCookedAt, new Date())}
                </p>
            )}
            <CookNotes notes={recipe.cookNotes} />
            {recipe.tags.length > 0 && (
                <ul aria-label="Štítky" className="flex flex-wrap gap-1.5 mt-3">
                    {recipe.tags.map((name) => (
                        <li key={name}>
                            <Link
                                href={"/?tag=" + encodeURIComponent(name)}
                                transitionTypes={["nav-back"]}
                                className="inline-block bg-nori text-rice text-[.8rem] px-2.75 py-1.25 rounded-full"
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
