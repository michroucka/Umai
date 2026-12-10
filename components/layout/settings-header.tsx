import Link from "next/link";
import { IconChevronLeft } from "@tabler/icons-react";

// Phones reach settings from the home header, wider screens from the sidebar, so the back link is phone only.
export function SettingsHeader({ title, backHref }: { title: string; backHref: string }) {
    return (
        <header className="flex items-center gap-3 pt-4.5 md:pt-9">
            <Link
                href={backHref}
                aria-label="Zpět"
                className="grid size-11 place-items-center rounded-full bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90 md:hidden"
                transitionTypes={["nav-back"]}
            >
                <IconChevronLeft size={22} />
            </Link>
            <h1 className="font-serif text-[1.953rem] leading-tight md:text-[2.441rem]">{title}</h1>
        </header>
    );
}
