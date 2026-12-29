import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Sticks to the bottom edge of the sheet it closes, in place of the tab bar; the negative margins cancel the sheet's
 *  padding, so the bar stays in the same spot when the page is scrolled to the end. */
export const actionBarClass =
    "surface-sheet sticky bottom-0 z-10 -mx-(--sheet-x) mt-auto -mb-(--page-bottom) flex gap-2.5 px-4.5 pt-3 pb-(--action-bar-bottom) md:px-(--sheet-x)";

export function RecipeCookBar({ onCook, shopping }: { onCook: () => void; shopping: ReactNode }) {
    return (
        <div className={cn(actionBarClass, "order-last lg:mx-0 lg:mt-3 lg:mb-0 lg:px-0")}>
            {shopping}
            <Button onClick={onCook} size="main" className="flex-1">
                Vařit
            </Button>
        </div>
    );
}
