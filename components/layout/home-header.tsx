import Image from "next/image";
import Link from "next/link";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";

export function HomeHeader() {
    return (
        <>
            <header className="flex items-center justify-between pt-5 md:hidden">
                <Image src="/brand/umai-horizontal.svg" alt="Umai" width={139} height={48} className="w-auto h-7.5" />
                <Link
                    className="size-11 rounded-full grid place-items-center bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90"
                    aria-label="Nastavení"
                    href="/settings"
                    transitionTypes={["nav-forward"]}
                >
                    <IconAdjustmentsHorizontal size={22} />
                </Link>
            </header>
            <h1 className="font-display text-[2rem] leading-tight mt-5.5 mb-4.5 md:mt-9 lg:text-[2.5rem]">Recepty</h1>
        </>
    );
}
