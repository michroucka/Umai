"use client";

import { startTransition, useOptimistic, useState } from "react";
import { IconTrash } from "@tabler/icons-react";
import { deleteCookNote } from "@/lib/actions/cook-notes";
import { formatPragueDate } from "@/lib/recipes/last-cooked";
import type { CookNote } from "@/lib/recipes/cooks";

export function CookNotes({ notes }: { notes: CookNote[] }) {
    const [visibleNotes, removeNote] = useOptimistic(notes, (current, removedCookId: number) =>
        current.filter((note) => note.cookId !== removedCookId),
    );

    const [deleteFailed, setDeleteFailed] = useState(false);

    if (visibleNotes.length === 0 && !deleteFailed) return null;

    function handleDelete(cookId: number) {
        setDeleteFailed(false);
        startTransition(async () => {
            removeNote(cookId);
            try {
                await deleteCookNote(cookId);
            } catch {
                setDeleteFailed(true);
            }
        });
    }

    return (
        <section className="mt-4">
            <h2 className="font-bold tracking-tight text-[1.1rem] mb-2">Poznámky na příště</h2>
            <ul className="flex flex-col gap-3">
                {visibleNotes.map((note) => (
                    <li key={note.cookId} className="flex items-start gap-2 text-[.92rem]">
                        <div className="flex-1">
                            <p className="text-rice-dim text-[.8rem]">{formatPragueDate(note.cookedAt)}</p>
                            <p className="whitespace-pre-line">{note.note}</p>
                        </div>
                        <button
                            type="button"
                            aria-label="Smazat poznámku"
                            onClick={() => handleDelete(note.cookId)}
                            className="-m-2 flex size-11 shrink-0 items-center justify-center text-rice-dim"
                        >
                            <IconTrash className="size-4.5" />
                        </button>
                    </li>
                ))}
            </ul>
            {deleteFailed && (
                <p role="alert" className="mt-2 text-[0.8rem] text-danger">
                    Poznámku se nepodařilo smazat
                </p>
            )}
        </section>
    );
}
