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
                "group/otp flex w-full items-center gap-4 has-disabled:opacity-50",
                containerClassName,
            )}
            spellCheck={false}
            className={cn("disabled:cursor-not-allowed", className)}
            {...props}
        />
    );
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
    return <div data-slot="input-otp-group" className={cn("flex min-w-0 flex-1 gap-1.5", className)} {...props} />;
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
                "relative flex h-15.5 min-w-0 flex-1 items-center justify-center rounded-[5px] bg-field pt-1 font-display text-[clamp(1.25rem,7.2vw,1.75rem)] leading-none text-ink transition-colors group-has-aria-invalid/otp:outline-2 group-has-aria-invalid/otp:outline-destructive first:rounded-l-2xl last:rounded-r-2xl data-[filled=true]:bg-rice data-[active=true]:bg-yuzu",
                className,
            )}
            {...props}
        >
            {char}
            {hasFakeCaret && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-7.5 w-0.75 animate-caret-blink bg-ink duration-1000" />
                </div>
            )}
        </div>
    );
}

export { InputOTP, InputOTPGroup, InputOTPSlot };
