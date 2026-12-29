import Image from "next/image";
import Link from "next/link";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

export function HomeTopBar() {
    return (
        <header className="flex items-center justify-between pt-5 md:hidden">
            <Image src="/brand/umai-horizontal.svg" alt="Umai" width={139} height={48} className="h-9 w-auto" />
            <Button variant="secondary" size="icon-lg" asChild>
                <Link aria-label="Nastavení" href="/settings" transitionTypes={["nav-forward"]}>
                    <IconAdjustmentsHorizontal />
                </Link>
            </Button>
        </header>
    );
}

// Title, search and the random pick: a column on phones, one row on wide screens.
export const homeToolsClass =
    "grid gap-y-3 md:grid-cols-[minmax(0,1fr)_280px] md:items-center md:gap-x-5 md:pt-7.5 xl:grid-cols-[auto_minmax(0,1fr)_322px] xl:gap-x-7";

export function HomeTitle() {
    return (
        <h1 className="mt-4 font-display text-[3.4rem] leading-[1.1] md:col-span-2 md:mt-0 md:text-[4rem] xl:col-span-1">
            Recepty
        </h1>
    );
}
