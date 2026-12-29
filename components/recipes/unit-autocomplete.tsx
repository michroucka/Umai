"use client";

import { useId, useRef, useState, type ComponentProps } from "react";
import { Command as CommandPrimitive, useCommandState } from "cmdk";
import { IconChevronDown } from "@tabler/icons-react";
import { CommandItem, CommandList } from "@/components/ui/command";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { filterUnitSuggestions, UNITS } from "@/lib/units";

// Free-text input with unit suggestions: any text is a valid value, picking a suggestion only fills it in.
// The input stays outside the popover so it keeps focus while the list is open. The cmdk root wraps
// both, so arrow keys and Enter pressed in the input move through and pick from the list in the portal.
export function UnitAutocomplete({
    value,
    onValueChange,
    onBlur,
    invalid,
    className,
    inputClassName,
}: {
    value: string;
    onValueChange: (value: string) => void;
    onBlur?: () => void;
    invalid?: boolean;
    className?: string;
    inputClassName?: string;
}) {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef<HTMLDivElement>(null);
    const listContainerId = useId();
    const suggestions = filterUnitSuggestions(UNITS, value);
    const isListShown = open && suggestions.length > 0;

    function pickUnit(unit: string) {
        onValueChange(unit);
        setOpen(false);
    }

    return (
        <Popover open={isListShown} onOpenChange={setOpen}>
            <PopoverAnchor asChild>
                <CommandPrimitive
                    ref={anchorRef}
                    shouldFilter={false}
                    loop
                    className={className}
                    onKeyDown={(event) => {
                        if (!isListShown && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                            setOpen(true);
                        }
                    }}
                >
                    <InputGroup className="h-full rounded-none border-0 bg-transparent has-[[data-slot][aria-invalid=true]]:ring-0 has-[[data-slot=input-group-control]:focus-visible]:ring-0">
                        <UnitInput
                            aria-label="Jednotka"
                            placeholder="Jednotka"
                            aria-expanded={isListShown}
                            aria-controls={isListShown ? listContainerId : undefined}
                            aria-invalid={invalid}
                            className={inputClassName}
                            value={value}
                            onChange={(event) => {
                                onValueChange(event.target.value);
                                setOpen(true);
                            }}
                            onClick={() => setOpen(true)}
                            onBlur={onBlur}
                        />
                        <InputGroupAddon align="inline-end">
                            <InputGroupButton
                                size="icon-xs"
                                tabIndex={-1}
                                aria-label="Zobrazit jednotky"
                                data-open={isListShown || undefined}
                                className="[&_svg]:transition-transform data-open:[&_svg]:rotate-180"
                                onClick={() => setOpen(!isListShown)}
                            >
                                <IconChevronDown />
                            </InputGroupButton>
                        </InputGroupAddon>
                    </InputGroup>
                    <PopoverContent
                        id={listContainerId}
                        align="start"
                        className="w-(--radix-popover-trigger-width) gap-0 p-1"
                        onOpenAutoFocus={(event) => event.preventDefault()}
                        onCloseAutoFocus={(event) => event.preventDefault()}
                        onInteractOutside={(event) => {
                            if (anchorRef.current?.contains(event.target as Node)) {
                                event.preventDefault();
                            }
                        }}
                        // Keeps focus (and the phone keyboard) in the input when a suggestion is tapped.
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        <CommandList label="Jednotky">
                            {suggestions.map((unit) => (
                                <CommandItem key={unit} value={unit} onSelect={() => pickUnit(unit)}>
                                    {unit}
                                </CommandItem>
                            ))}
                        </CommandList>
                    </PopoverContent>
                </CommandPrimitive>
            </PopoverAnchor>
        </Popover>
    );
}

function UnitInput(props: ComponentProps<typeof InputGroupInput>) {
    const highlightedItemId = useCommandState((state) => state.selectedItemId);

    return (
        <InputGroupInput
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-activedescendant={props["aria-expanded"] ? highlightedItemId : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            {...props}
        />
    );
}
