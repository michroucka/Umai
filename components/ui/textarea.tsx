import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
    return (
        <textarea
            data-slot="textarea"
            className={cn(
                "flex field-sizing-content min-h-20 w-full rounded-2xl px-4 py-3 border-2 border-transparent bg-field text-[1.05rem] leading-snug font-medium transition-colors outline-none placeholder:font-medium placeholder:text-muted-foreground focus-visible:border-leaf disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
                className,
            )}
            {...props}
        />
    );
}

export { Textarea };
