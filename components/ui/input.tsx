import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
    return (
        <input
            type={type}
            data-slot="input"
            className={cn(
                "h-13.5 w-full min-w-0 rounded-2xl px-4 py-1 file:inline-flex file:border-0 file:bg-transparent file:text-base file:font-semibold file:text-foreground border-2 border-transparent bg-field text-[1.05rem] font-semibold transition-colors outline-none placeholder:font-medium placeholder:text-muted-foreground focus-visible:border-leaf disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
                className,
            )}
            {...props}
        />
    );
}

export { Input };
