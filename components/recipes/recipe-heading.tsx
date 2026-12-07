import { RecipeWithDetails } from "@/lib/types";
import { Icon, IconClock, IconList } from "@tabler/icons-react";
import { formatLastCooked } from "@/lib/recipes/last-cooked";
import { formatPrepTime, pluralize } from "@/lib/utils";
import Link from "next/link";
import { CookNotes } from "@/components/recipes/cook-notes";

const ingredientPluralForms = { one: "surovina", few: "suroviny", other: "surovin" };

function MetaItem({ Icon, label }: { Icon: Icon; label: string }) {
    return (
        <div className="inline-flex items-center gap-1.5">
            <Icon className="size-4.5 text-nori-light" />
            <span>{label}</span>
        </div>
    );
}

export function RecipeHeading({ recipe }: { recipe: RecipeWithDetails }) {
    const ingredientLabel = `${recipe.ingredients.length} ${pluralize(recipe.ingredients.length, ingredientPluralForms)}`;

    return (
        <div>
            <h1 className="font-serif text-[2.441rem] leading-[1.02] mt-5.5 mb-3 text-balance lg:text-[2.441rem] lg:mt-1 xl:text-[3.2rem]">
                {recipe.name}
            </h1>
            <div className="flex flex-wrap gap-4 text-rice-dim text-[.92rem]">
                {!!recipe.prepTime && <MetaItem Icon={IconClock} label={formatPrepTime(recipe.prepTime)} />}
                <MetaItem Icon={IconList} label={ingredientLabel} />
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
