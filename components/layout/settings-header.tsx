import Link from "next/link";
import { IconChevronLeft } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

// Wider screens reach the settings from the sidebar, so the link back to the app is phone only;
// the link from a subpage back to the settings shows everywhere.
export function SettingsHeader({ title, backHref }: { title: string; backHref: string }) {
    const isBackToApp = backHref === "/";

    return (
        <header className="flex items-center gap-3 pt-4.5 md:pt-9">
            <Link
                href={backHref}
                aria-label="Zpět"
                className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90",
                    isBackToApp && "md:hidden",
                )}
                transitionTypes={["nav-back"]}
            >
                <IconChevronLeft size={22} />
            </Link>
            <h1 className="font-serif text-[1.953rem] leading-tight md:text-[2.441rem]">{title}</h1>
        </header>
    );
}
