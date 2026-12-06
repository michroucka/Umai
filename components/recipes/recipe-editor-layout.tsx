import type { ReactNode } from "react";

// One centered column below xl; from xl the tips sit in a sticky column on the right. At lg the form column would shrink under 300px.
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
        <div className="mx-auto max-w-[760px] xl:max-w-[1120px]">
            {header}
            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start xl:gap-12">
                <div>{children}</div>
                <aside aria-label="Tipy" className="hidden xl:sticky xl:top-6 xl:mt-4.5 xl:flex xl:flex-col xl:gap-3">
                    {tips}
                </aside>
            </div>
        </div>
    );
}
