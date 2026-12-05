import { RecipeWithDetails } from "@/lib/types";
import { Icon, IconClock, IconList } from "@tabler/icons-react";
import { formatPrepTime, pluralize } from "@/lib/utils";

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
        </div>
    );
}
