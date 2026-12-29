"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import { Icon, IconBook2, IconPlus, IconAdjustmentsHorizontal, IconShoppingCart } from "@tabler/icons-react";
import Image from "next/image";
import { usePageHasActionBar } from "@/hooks/use-page-has-action-bar";

type NavbarItem = {
    href: string;
    label: string;
    Icon: Icon;
    isActive: (path: string) => boolean;
    hideOnMobile?: boolean;
};

const NAVBAR_ITEMS: NavbarItem[] = [
    {
        href: "/",
        label: "Recepty",
        Icon: IconBook2,
        isActive: (path) => path === "/" || (path.startsWith("/recipes/") && path !== "/recipes/new"),
    },
    {
        href: "/shopping",
        label: "Nákup",
        Icon: IconShoppingCart,
        isActive: (path) => path === "/shopping",
    },
    {
        href: "/recipes/new",
        label: "Přidat",
        Icon: IconPlus,
        isActive: (path) => path === "/recipes/new",
    },
    {
        href: "/settings",
        label: "Nastavení",
        Icon: IconAdjustmentsHorizontal,
        isActive: (path) => path.startsWith("/settings"),
        hideOnMobile: true,
    },
];

export function Navbar() {
    const path = usePathname();
    const isReplacedByActionBar = usePageHasActionBar();

    return (
        <nav
            aria-label="Hlavní navigace"
            className={cn(
                "fixed inset-x-0 bottom-0 z-50 h-(--tab-bar-clearance) bg-nori-deep px-2 pt-2",
                isReplacedByActionBar && "max-md:hidden",
                "md:sticky md:inset-x-auto md:top-(--status-bar-strip) md:bottom-auto md:flex md:h-[calc(100dvh-var(--status-bar-strip))] md:flex-col md:gap-6 md:px-2.5 md:py-7.5",
                "lg:px-4.5",
            )}
            style={{ viewTransitionName: "navbar" }}
        >
            <Link href="/" className="hidden md:block lg:px-3.5" transitionTypes={["nav-fade"]}>
                <Image src="/brand/umai-horizontal.svg" alt="Umai" width={139} height={48} className="w-full lg:w-33" />
            </Link>
            <ul className="grid grid-cols-3 md:grid-cols-1 md:gap-1.5">
                {NAVBAR_ITEMS.map((item) => (
                    <li key={item.href} className={cn(item.hideOnMobile && "hidden md:block")}>
                        <Link
                            href={item.href}
                            aria-current={item.isActive(path) ? "page" : undefined}
                            className={cn(
                                "group flex flex-col items-center gap-0.75 rounded-2xl text-[0.8rem] font-bold text-rice",
                                "md:py-1.5",
                                "lg:h-13.5 lg:flex-row lg:gap-3.5 lg:rounded-full lg:px-4.5 lg:py-0 lg:text-[1.1rem]",
                                "lg:hover:bg-nori lg:aria-[current=page]:bg-yuzu lg:aria-[current=page]:text-ink",
                            )}
                            transitionTypes={["nav-fade"]}
                        >
                            <span className="grid h-8.5 w-15.5 shrink-0 place-items-center rounded-full transition-colors duration-200 group-aria-[current=page]:bg-yuzu group-aria-[current=page]:text-ink lg:w-auto">
                                <item.Icon size={23} />
                            </span>
                            <span className="leading-[1.3]">{item.label}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
