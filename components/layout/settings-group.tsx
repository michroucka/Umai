import type { ReactNode } from "react";

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mt-6.5">
            <h2 className="mb-2 font-sans text-[0.8rem] font-bold tracking-[0.12em] text-nori-light uppercase">
                {title}
            </h2>
            <div className="overflow-hidden rounded-card bg-slate">{children}</div>
        </section>
    );
}

export const settingsRowClass =
    "flex w-full items-center gap-3.5 border-b border-line px-4 py-3.75 text-left last:border-b-0 [&>svg]:shrink-0 [&>svg]:text-nori-light";
