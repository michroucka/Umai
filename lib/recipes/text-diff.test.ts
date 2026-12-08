import { describe, expect, it } from "vitest";
import { diffText, hasTextChanged, type DiffSegment } from "./text-diff";

function joinKinds(segments: DiffSegment[], kinds: DiffSegment["kind"][]) {
    return segments
        .filter((segment) => kinds.includes(segment.kind))
        .map((segment) => segment.text)
        .join("");
}

describe("diffText", () => {
    it("marks removed and added words", () => {
        const before = "Přidejte mouku.";
        const after = "Přidejte {250 g} mouky.";
        const segments = diffText(before, after);

        expect(segments.some((s) => s.kind === "removed" && s.text.includes("mouku"))).toBe(true);
        expect(segments.some((s) => s.kind === "added" && s.text.includes("{250 g}") && s.text.includes("mouky"))).toBe(
            true,
        );
        expect(joinKinds(segments, ["same", "added"])).toBe(after);
        expect(joinKinds(segments, ["same", "removed"])).toBe(before);
    });

    it("returns one same segment for identical texts", () => {
        expect(diffText("Vařte 5 minut.", "Vařte 5 minut.")).toEqual([{ text: "Vařte 5 minut.", kind: "same" }]);
    });

    it("returns one added segment when the old text is empty", () => {
        expect(diffText("", "{1} do těsta")).toEqual([{ text: "{1} do těsta", kind: "added" }]);
    });
});

describe("hasTextChanged", () => {
    it("treats null and whitespace as empty", () => {
        expect(hasTextChanged(null, " ")).toBe(false);
    });

    it("ignores surrounding whitespace", () => {
        expect(hasTextChanged("a", "a ")).toBe(false);
    });

    it("detects a different text", () => {
        expect(hasTextChanged("a", "b")).toBe(true);
    });
});
