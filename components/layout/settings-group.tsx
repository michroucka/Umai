import type { ReactNode } from "react";
import Link from "next/link";
import { IconChevronRight, type Icon } from "@tabler/icons-react";

export function SettingsContent({ children }: { children: ReactNode }) {
    return <div className="flex w-full max-w-[680px] flex-col gap-7">{children}</div>;
}

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section>
            <h2 className="mb-1.5 text-[1.25rem] leading-tight font-extrabold text-leaf">{title}</h2>
            {children}
        </section>
    );
}

export function SettingsIcon({ Icon }: { Icon: Icon }) {
    return (
        <span
            aria-hidden
            className="grid size-11.5 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"
        >
            <Icon size={23} />
        </span>
    );
}

export const settingsRowClass = "flex min-h-17 w-full items-center gap-3.5 py-1.5 text-left";

export function SettingsRowText({ title, description }: { title: ReactNode; description?: ReactNode }) {
    return (
        <div className="min-w-0 flex-1">
            <p className="text-[1.1rem] leading-tight font-bold wrap-break-word">{title}</p>
            {description && <p className="mt-0.5 text-[.95rem] leading-[1.35] wrap-break-word">{description}</p>}
        </div>
    );
}

export function SettingsLinkRow({
    href,
    Icon,
    title,
    description,
}: {
    href: string;
    Icon: Icon;
    title: string;
    description: string;
}) {
    return (
        <Link href={href} className={settingsRowClass} transitionTypes={["nav-forward"]}>
            <SettingsIcon Icon={Icon} />
            <SettingsRowText title={title} description={description} />
            <IconChevronRight size={22} className="shrink-0" />
        </Link>
    );
}
