"use client";

import { useState, type KeyboardEvent, type Ref } from "react";
import { IconX } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { MAX_TAG_LENGTH, MAX_TAGS_PER_RECIPE, normalizeTagNames, tagKey } from "@/lib/recipes/tag-names";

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
        // Enter that confirms an IME composition (e.g. a phone keyboard's suggestion) must not add the tag yet.
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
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
                        maxLength={MAX_TAG_LENGTH}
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

// Typed names take the spelling of an existing tag with the same key, so "polevka" becomes "Polévka".
export function withTags(selected: string[], names: string[], existingTags: string[]) {
    const existingByKey = new Map(existingTags.map((name) => [tagKey(name), name]));
    const spelled = names.map((name) => existingByKey.get(tagKey(name)) ?? name);
    return normalizeTagNames([...selected, ...spelled]);
}
