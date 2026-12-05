import { ReactNode } from "react";
import { IconX } from "@tabler/icons-react";
import { DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// A bottom sheet on phones and a centered dialog from md, as the redesign asks for dialogs.
export function CookSheetContent({
    title,
    description,
    className,
    children,
}: {
    title: string;
    description?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <DialogContent
            aria-describedby={undefined}
            showCloseButton={false}
            className={cn(
                "top-auto bottom-0 left-0 max-h-[86dvh] max-w-none sm:max-w-none translate-x-0 translate-y-0 content-start gap-1 overflow-y-auto rounded-none rounded-t-sheet bg-slate px-5 pt-6 pb-[max(1.625rem,env(safe-area-inset-bottom))] text-base ring-0",
                "data-open:slide-in-from-bottom data-closed:slide-out-to-bottom data-open:zoom-in-100 data-closed:zoom-out-100",
                "md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[80dvh] md:w-[min(480px,calc(100%-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-sheet md:p-6",
                "md:data-open:slide-in-from-bottom-0 md:data-closed:slide-out-to-bottom-0 md:data-open:zoom-in-95 md:data-closed:zoom-out-95",
                className,
            )}
        >
            <DialogClose asChild>
                <Button variant="ghost" size="icon" className="absolute top-3 right-3" aria-label="Zavřít">
                    <IconX />
                </Button>
            </DialogClose>
            <DialogTitle className="pr-12 font-serif text-[1.5625rem] font-normal leading-tight">{title}</DialogTitle>
            {description && <p className="text-rice-dim">{description}</p>}
            {children}
        </DialogContent>
    );
}
