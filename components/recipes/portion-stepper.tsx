import { Button } from "@/components/ui/button";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { MAX_PORTIONS, MIN_PORTIONS, PORTIONS_PLURAL_FORMS } from "@/lib/recipes/portions";
import { pluralize } from "@/lib/utils";

export function PortionStepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    return (
        <div className="flex items-center gap-1.5 min-[360px]:gap-3">
            <Button
                type="button"
                variant="secondary"
                size="icon"
                className="active:not-aria-[haspopup]:scale-88 [&_svg]:stroke-3"
                onClick={() => onChange(value - 1)}
                disabled={value <= MIN_PORTIONS}
                aria-label="Ubrat porci"
            >
                <IconMinus className="size-5.5" />
            </Button>
            <output className="min-w-16 text-center text-[1.15rem] font-extrabold whitespace-nowrap tabular-nums">
                {value} {pluralize(value, PORTIONS_PLURAL_FORMS)}
            </output>
            <Button
                type="button"
                variant="secondary"
                size="icon"
                className="active:not-aria-[haspopup]:scale-88 [&_svg]:stroke-3"
                onClick={() => onChange(value + 1)}
                disabled={value >= MAX_PORTIONS}
                aria-label="Přidat porci"
            >
                <IconPlus className="size-5.5" />
            </Button>
        </div>
    );
}
