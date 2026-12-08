import { diffWords } from "diff";

export type DiffSegment = {
    text: string;
    kind: "same" | "added" | "removed";
};

export function diffText(before: string, after: string): DiffSegment[] {
    return diffWords(before, after).map((part) => ({
        text: part.value,
        kind: part.added ? "added" : part.removed ? "removed" : "same",
    }));
}

export function hasTextChanged(before: string | null, after: string | null): boolean {
    return (before ?? "").trim() !== (after ?? "").trim();
}
