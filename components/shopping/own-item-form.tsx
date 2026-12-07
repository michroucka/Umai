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
        <form onSubmit={handleSubmit}>
            <label className="flex items-center gap-2.5 bg-slate rounded-2xl px-3.5 min-h-13 border border-transparent transition-colors duration-200 focus-within:border-nori-light">
                <IconPlus size={22} aria-hidden />
                <input
                    className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-rice-dim"
                    type="text"
                    enterKeyHint="enter"
                    placeholder="Mléko, pečivo…"
                    aria-label="Přidat položku"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </label>
        </form>
    );
}
