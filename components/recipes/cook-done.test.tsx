// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { saveCookNote } from "@/lib/actions/cook-notes";
import { CookDone } from "@/components/recipes/cook-done";

vi.mock("@/lib/actions/cook-notes", () => ({ saveCookNote: vi.fn() }));

beforeEach(() => {
    vi.mocked(saveCookNote).mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

const noteField = () => screen.getByLabelText<HTMLTextAreaElement>("Poznámka na příště");
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Uložit poznámku" });

function ControlledCookDone({ cookId = 5, recordFailed = false }: { cookId?: number | null; recordFailed?: boolean }) {
    const [note, setNote] = useState("");
    const [saved, setSaved] = useState(false);
    return (
        <CookDone
            cookId={cookId}
            recordFailed={recordFailed}
            note={note}
            onNoteChange={setNote}
            saved={saved}
            onSaved={() => setSaved(true)}
        />
    );
}

describe("CookDone note form", () => {
    it("labels the textarea and limits its length", () => {
        render(<ControlledCookDone />);
        expect(noteField().maxLength).toBe(1000);
    });

    it("disables saving while the text is blank", async () => {
        render(<ControlledCookDone />);
        expect(saveButton().disabled).toBe(true);
        await userEvent.type(noteField(), "   ");
        expect(saveButton().disabled).toBe(true);
        await userEvent.type(noteField(), "více soli");
        expect(saveButton().disabled).toBe(false);
    });

    it("disables saving while the cook id is unknown", async () => {
        render(<ControlledCookDone cookId={null} />);
        await userEvent.type(noteField(), "více soli");
        expect(saveButton().disabled).toBe(true);
    });

    it("saves the note and replaces the form with a confirmation", async () => {
        render(<ControlledCookDone />);
        await userEvent.type(noteField(), "více soli");
        await userEvent.click(saveButton());
        expect(saveCookNote).toHaveBeenCalledExactlyOnceWith(5, "více soli");
        expect(await screen.findByText("Poznámka uložena")).toBeTruthy();
        expect(screen.queryByLabelText("Poznámka na příště")).toBeNull();
    });

    it("shows an error and keeps the text when saving fails", async () => {
        vi.mocked(saveCookNote).mockRejectedValue(new Error("offline"));
        render(<ControlledCookDone />);
        await userEvent.type(noteField(), "více soli");
        await userEvent.click(saveButton());
        expect(await screen.findByText("Poznámku se nepodařilo uložit")).toBeTruthy();
        expect(noteField().value).toBe("více soli");
    });

    it("keeps pointer presses in the form from reaching a draggable parent", () => {
        const parentPointerDown = vi.fn();
        const { container } = render(<ControlledCookDone />);
        container.addEventListener("pointerdown", parentPointerDown);
        fireEvent.pointerDown(noteField());
        fireEvent.pointerDown(saveButton());
        expect(parentPointerDown).not.toHaveBeenCalled();
    });

    it("shows the note it is given and reports typing", async () => {
        const onNoteChange = vi.fn();
        render(
            <CookDone
                cookId={5}
                recordFailed={false}
                note="více soli"
                onNoteChange={onNoteChange}
                saved={false}
                onSaved={vi.fn()}
            />,
        );
        expect(noteField().value).toBe("více soli");
        await userEvent.type(noteField(), "x");
        expect(onNoteChange).toHaveBeenCalledWith("více solix");
    });

    it("shows the confirmation instead of the form when already saved", () => {
        render(
            <CookDone
                cookId={5}
                recordFailed={false}
                note="více soli"
                onNoteChange={vi.fn()}
                saved
                onSaved={vi.fn()}
            />,
        );
        expect(screen.getByRole("status").textContent).toBe("Poznámka uložena");
        expect(screen.queryByLabelText("Poznámka na příště")).toBeNull();
    });

    it("keeps an empty status region until the note is saved", async () => {
        render(<ControlledCookDone />);
        expect(screen.getByRole("status").textContent).toBe("");
        await userEvent.type(noteField(), "více soli");
        await userEvent.click(saveButton());
        expect(await screen.findByText("Poznámka uložena")).toBeTruthy();
        expect(screen.getAllByRole("status")).toHaveLength(1);
    });

    it("explains why saving is unavailable when the cook could not be recorded", async () => {
        render(<ControlledCookDone cookId={null} recordFailed />);
        expect(screen.getByText("Poznámku teď nejde uložit")).toBeTruthy();
        await userEvent.type(noteField(), "více soli");
        expect(saveButton().disabled).toBe(true);
    });
});
