"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UmaiBowl } from "@/components/recipes/umai-bowl";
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

export function CookDone() {
    return (
        <div className="flex min-h-full flex-col items-center justify-center text-center">
            <UmaiBowl className="h-[clamp(5rem,calc(100dvh-30.5rem),14.5rem)] w-auto animate-pop" />
            {/* The caron of "ť" would run into the exclamation mark. */}
            <h2 className="mt-5 font-display text-[clamp(1.9rem,10.2vw,2.5rem)] leading-[1.2] whitespace-nowrap lg:text-[3.5rem]">
                Dobrou chuť<span className="ml-[0.17em]">!</span>
            </h2>
        </div>
    );
}

export function CookNoteForm({ cookId, recordFailed, note, onNoteChange, saved, onSaved }: CookNoteProps) {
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
            <p role="status" className="text-[1.05rem] font-bold not-empty:mb-3.5">
                {saved ? "Poznámka uložena" : ""}
            </p>
            {!saved && (
                <div className="mb-2.5 flex flex-col gap-2">
                    <Label htmlFor="cook-note">Poznámka na příště</Label>
                    <Textarea
                        id="cook-note"
                        value={note}
                        maxLength={COOK_NOTE_MAX_LENGTH}
                        placeholder="Co příště udělat jinak?"
                        onChange={(event) => onNoteChange(event.target.value)}
                        className="max-h-40"
                    />
                    {failed && (
                        <p role="alert" className="font-semibold text-destructive">
                            Poznámku se nepodařilo uložit
                        </p>
                    )}
                    {recordFailed && <p>Poznámku teď nejde uložit</p>}
                    <Button
                        size="main"
                        className="mt-1.5"
                        onClick={save}
                        disabled={cookId === null || note.trim() === "" || isSaving}
                    >
                        {isSaving ? "Ukládám…" : "Uložit poznámku"}
                    </Button>
                </div>
            )}
        </>
    );
}
