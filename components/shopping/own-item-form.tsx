"use client";

import { type FormEvent, useState } from "react";
import { IconPlus } from "@tabler/icons-react";

export function OwnItemForm({ onAdd }: { onAdd: (name: string) => void }) {
    const [name, setName] = useState("");

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return;
        onAdd(trimmedName);
        setName("");
    }

    return (
        <form onSubmit={handleSubmit} className="pb-5">
            <label className="relative flex h-14 max-w-[680px] items-center gap-3 rounded-full border-2 border-transparent bg-field px-4.5 transition-colors duration-200 focus-within:border-leaf">
                <IconPlus size={24} aria-hidden className="shrink-0" />
                <input
                    className="min-w-0 flex-1 bg-transparent text-[1.1rem] font-semibold outline-none placeholder:text-foreground"
                    type="text"
                    enterKeyHint="enter"
                    placeholder="Přidat položku"
                    aria-label="Přidat položku"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>
        </form>
    );
}
