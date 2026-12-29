"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { OTPInput, OTPInputContext } from "input-otp";

function InputOTP({
    className,
    containerClassName,
    ...props
}: React.ComponentProps<typeof OTPInput> & {
    containerClassName?: string;
}) {
    return (
        <OTPInput
            data-slot="input-otp"
            containerClassName={cn(
                "flex h-16 w-full items-center gap-5 rounded-2xl border border-transparent bg-slate px-4 transition-colors has-focus:border-nori-light has-disabled:opacity-50 has-aria-invalid:border-destructive",
                containerClassName,
            )}
            spellCheck={false}
            className={cn("disabled:cursor-not-allowed", className)}
            {...props}
        />
    );
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
    return <div data-slot="input-otp-group" className={cn("flex flex-1 items-center gap-1.5", className)} {...props} />;
}

function InputOTPSlot({
    index,
    className,
    ...props
}: React.ComponentProps<"div"> & {
    index: number;
}) {
    const inputOTPContext = React.useContext(OTPInputContext);
    const { char, hasFakeCaret, isActive } = inputOTPContext?.slots[index] ?? {};

    return (
        <div
            data-slot="input-otp-slot"
            data-active={isActive}
            data-filled={Boolean(char)}
            className={cn(
                "relative flex h-9 min-w-0 flex-1 items-center justify-center text-2xl font-semibold after:absolute after:inset-x-0.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-rice-dim/40 after:transition-colors data-[active=true]:after:bg-nori-light data-[filled=true]:after:bg-transparent",
                className,
            )}
            {...props}
        >
            {char}
            {hasFakeCaret && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-6 w-0.5 animate-caret-blink rounded-full bg-nori-light duration-1000" />
                </div>
            )}
        </div>
    );
}

export { InputOTP, InputOTPGroup, InputOTPSlot };
