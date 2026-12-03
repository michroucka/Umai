import { Button } from "@/components/ui/button";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";

export function PortionStepper({
    value,
    min,
    max,
    onChange,
}: {
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
}) {
    return (
        <div className="flex items-center">
            <Button variant="ghost" size="icon-sm" onClick={() => onChange(value - 1)} disabled={value <= min}>
                <IconMinus className="size-4" />
            </Button>
            <Input
                type="number"
                value={value}
                min={min}
                max={max}
                onChange={(e) => onChange(Number(e.target.value))}
                onFocus={(e) => e.target.select()}
                className="max-w-10 text-center [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <Button variant="ghost" size="icon-sm" onClick={() => onChange(value + 1)} disabled={value >= max}>
                <IconPlus className="size-4" />
            </Button>
        </div>
    );
}
