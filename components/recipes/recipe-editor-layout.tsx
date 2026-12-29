import type { ReactNode } from "react";
import { PageSheet } from "@/components/layout/page-sheet";

// One column below xl; from xl the tips sit in a sticky column on the right. At lg the form column would shrink under 300px.
export function RecipeEditorLayout({
    header,
    tips,
    children,
}: {
    header: ReactNode;
    tips: ReactNode;
    children: ReactNode;
}) {
    return (
        <>
            {header}
            <PageSheet>
                <div className="flex w-full max-w-[760px] flex-1 flex-col xl:grid xl:max-w-[1120px] xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-x-14">
                    <div className="flex flex-1 flex-col">{children}</div>
                    <aside
                        aria-label="Tipy"
                        className="hidden xl:sticky xl:top-7 xl:flex xl:flex-col xl:gap-3 xl:self-start"
                    >
                        {tips}
                    </aside>
                </div>
            </PageSheet>
        </>
    );
}
