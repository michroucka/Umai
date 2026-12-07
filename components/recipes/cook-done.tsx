"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UmaiKanji } from "@/components/recipes/umai-kanji";
import { saveCookNote } from "@/lib/actions/cook-notes";
import { COOK_NOTE_MAX_LENGTH } from "@/lib/recipes/cook-note";

type CookNoteProps = {
    cookId: number | null;
    recordFailed: boolean;
    note: string;
    onNoteChange: (note: string) => void;
    saved: boolean;
    onSaved: () => void;
};

export function CookDone(props: CookNoteProps) {
    return (
        <div className="pt-6 text-center">
            <UmaiKanji className="mx-auto mb-2.5 h-18 w-auto animate-pop text-yuzu" />
            <h2 className="font-serif text-[2.441rem] leading-tight">Dobrou chuť!</h2>
            <CookNoteForm {...props} />
        </div>
    );
}

function CookNoteForm({ cookId, recordFailed, note, onNoteChange, saved, onSaved }: CookNoteProps) {
    const [failed, setFailed] = useState(false);
    const [isSaving, startSaving] = useTransition();

    function save() {
        if (cookId === null) return;
        setFailed(false);
        startSaving(async () => {
            try {
                await saveCookNote(cookId, note);
                onSaved();
            } catch {
                setFailed(true);
            }
        });
    }

    return (
        <>
            <p role="status" className="mt-6 text-sm text-muted-foreground empty:hidden">
                {saved ? "Poznámka uložena" : ""}
            </p>
            {!saved && (
                <div
                    // The step slide is draggable; motion listens for pointerdown natively on it, so stop the event in the capture phase.
                    onPointerDownCapture={(event) => event.stopPropagation()}
                    className="mx-auto mt-6 flex max-w-sm flex-col gap-2 text-left"
                >
                    <Label htmlFor="cook-note">Poznámka na příště</Label>
                    <Textarea
                        id="cook-note"
                        value={note}
                        maxLength={COOK_NOTE_MAX_LENGTH}
                        placeholder="Co příště udělat jinak?"
                        onChange={(event) => onNoteChange(event.target.value)}
                        className="min-h-24 rounded-[14px] border-transparent bg-slate px-3.5 py-3 md:text-base focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate"
                    />
                    {failed && (
                        <p role="alert" className="text-[0.8rem] text-danger">
                            Poznámku se nepodařilo uložit
                        </p>
                    )}
                    {recordFailed && <p className="text-[0.8rem] text-muted-foreground">Poznámku teď nejde uložit</p>}
                    <Button onClick={save} disabled={cookId === null || note.trim() === "" || isSaving}>
                        {isSaving ? "Ukládám…" : "Uložit poznámku"}
                    </Button>
                </div>
            )}
        </>
    );
}
