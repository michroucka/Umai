import { Button } from "@/components/ui/button";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { MAX_PORTIONS, MIN_PORTIONS, PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { pluralize } from "@/lib/utils";

export function PortionStepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    return (
        <div className="bg-ink rounded-full p-1 flex items-center gap-1">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="active:bg-slate-hi active:not-aria-[haspopup]:scale-88"
                onClick={() => onChange(value - 1)}
                disabled={value <= MIN_PORTIONS}
                aria-label="Ubrat porci"
            >
                <IconMinus className="size-5.5" />
            </Button>
            <output className="text-center">
                <span className="block min-w-16 font-bold text-xl tabular-nums">{value}</span>
                <span className="block text-[.7rem] font-medium text-rice-dim -mt-0.5">
                    {pluralize(value, PORTIONS_PLURAL_FORMS)}
                </span>
            </output>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="active:bg-slate-hi active:not-aria-[haspopup]:scale-88"
                onClick={() => onChange(value + 1)}
                disabled={value >= MAX_PORTIONS}
                aria-label="Přidat porci"
            >
                <IconPlus className="size-5.5" />
            </Button>
        </div>
    );
}
