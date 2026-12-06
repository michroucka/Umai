"use client";

import { useState, type KeyboardEvent, type Ref } from "react";
import { IconX } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { MAX_TAGS_PER_RECIPE, tagKey, withTags } from "@/lib/recipes/tag-names";

const MAX_SUGGESTIONS = 8;

const chipClass = "inline-flex h-9 items-center rounded-full text-[.9rem]";

export function RecipeTagsField({
    value,
    onChange,
    suggestions,
    inputRef,
}: {
    value: string[];
    onChange: (tags: string[]) => void;
    suggestions: string[];
    inputRef?: Ref<HTMLInputElement>;
}) {
    const [draft, setDraft] = useState("");

    const selectedKeys = new Set(value.map(tagKey));
    const draftKey = tagKey(draft);
    const visibleSuggestions = suggestions
        .filter((name) => !selectedKeys.has(tagKey(name)) && tagKey(name).includes(draftKey))
        .slice(0, MAX_SUGGESTIONS);
    const canAddMore = value.length < MAX_TAGS_PER_RECIPE;

    function addTags(names: string[]) {
        onChange(withTags(value, names, suggestions));
    }

    function handleDraftChange(text: string) {
        const parts = text.split(",");
        const remainder = parts.pop()!;
        if (parts.length > 0) addTags(parts);
        setDraft(remainder);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Enter") {
            // Enter must never submit the form; while it confirms an IME composition (e.g. a phone keyboard's
            // suggestion) it must not add the tag yet either.
            event.preventDefault();
            if (event.nativeEvent.isComposing) return;
            addTags([draft]);
            setDraft("");
        } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
            onChange(value.slice(0, -1));
        }
    }

    function pickSuggestion(name: string) {
        addTags([name]);
        setDraft("");
    }

    return (
        <div className="flex flex-col gap-3">
            {value.length > 0 && (
                <ul aria-label="Vybrané štítky" className="flex flex-wrap gap-2">
                    {value.map((name) => (
                        <li key={name} className={`${chipClass} bg-nori pl-3.5 pr-1 text-rice`}>
                            {name}
                            <button
                                type="button"
                                aria-label={`Odebrat štítek ${name}`}
                                onClick={() => onChange(value.filter((tag) => tag !== name))}
                                className="ml-0.5 grid size-8 place-items-center rounded-full active:bg-nori-light"
                            >
                                <IconX className="size-4" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {canAddMore && (
                <>
                    <Input
                        ref={inputRef}
                        type="text"
                        aria-label="Přidat štítek"
                        placeholder="Přidat štítek"
                        autoComplete="off"
                        enterKeyHint="enter"
                        value={draft}
                        onChange={(event) => handleDraftChange(event.target.value)}
                        onKeyDown={handleKeyDown}
                        className="h-auto rounded-[14px] border-transparent bg-slate px-3.5 py-3 md:text-base focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate"
                    />
                    {visibleSuggestions.length > 0 && (
                        <div role="group" aria-label="Návrhy štítků" className="flex flex-wrap gap-2">
                            {visibleSuggestions.map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => pickSuggestion(name)}
                                    className={`${chipClass} bg-slate px-3.5 text-rice-dim active:bg-slate-hi`}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
