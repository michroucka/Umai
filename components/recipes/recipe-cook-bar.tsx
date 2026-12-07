import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { IconFlame } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

// On phones the bar sticks to the screen edge and pads itself above the floating tab bar, so its background
// covers the steps scrolling underneath. The negative bottom margin cancels the page's bottom padding,
// which keeps the bar in the same spot when the page is scrolled to the end (from lg the detail grid cancels it).
export function RecipeCookBar({ onCook, shopping }: { onCook: () => void; shopping: ReactNode }) {
    return (
        <div
            className={cn(
                "order-4 sticky bottom-0 z-10 flex gap-2.5 -mx-5 px-5 pt-3.5 pb-[calc(var(--tab-bar-clearance)+1.125rem)] mt-7",
                "-mb-[calc(var(--tab-bar-clearance)+2.375rem)]",
                "bg-[linear-gradient(to_top,var(--color-ink)_calc(100%-2.1rem),transparent)]",
                "md:mx-0 md:px-0 md:pb-4.5 md:-mb-14 lg:mb-0 lg:mt-auto lg:pt-7",
            )}
        >
            {shopping}
            <Button onClick={onCook} className="h-16 flex-1 gap-2 text-xl lg:flex-[0_1_360px]">
                <IconFlame className="size-5.5" />
                Vařit
            </Button>
        </div>
    );
}
