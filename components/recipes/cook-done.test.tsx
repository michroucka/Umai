// @vitest-environment jsdom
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

describe("CookDone note form", () => {
    it("labels the textarea and limits its length", () => {
        render(<CookDone cookId={5} />);
        expect(noteField().maxLength).toBe(1000);
    });

    it("disables saving while the text is blank", async () => {
        render(<CookDone cookId={5} />);
        expect(saveButton().disabled).toBe(true);
        await userEvent.type(noteField(), "   ");
        expect(saveButton().disabled).toBe(true);
        await userEvent.type(noteField(), "více soli");
        expect(saveButton().disabled).toBe(false);
    });

    it("disables saving while the cook id is unknown", async () => {
        render(<CookDone cookId={null} />);
        await userEvent.type(noteField(), "více soli");
        expect(saveButton().disabled).toBe(true);
    });

    it("saves the note and replaces the form with a confirmation", async () => {
        render(<CookDone cookId={5} />);
        await userEvent.type(noteField(), "více soli");
        await userEvent.click(saveButton());
        expect(saveCookNote).toHaveBeenCalledExactlyOnceWith(5, "více soli");
        expect(await screen.findByText("Poznámka uložena")).toBeTruthy();
        expect(screen.queryByLabelText("Poznámka na příště")).toBeNull();
    });

    it("shows an error and keeps the text when saving fails", async () => {
        vi.mocked(saveCookNote).mockRejectedValue(new Error("offline"));
        render(<CookDone cookId={5} />);
        await userEvent.type(noteField(), "více soli");
        await userEvent.click(saveButton());
        expect(await screen.findByText("Poznámku se nepodařilo uložit")).toBeTruthy();
        expect(noteField().value).toBe("více soli");
    });

    it("keeps pointer presses in the form from reaching a draggable parent", () => {
        const parentPointerDown = vi.fn();
        const { container } = render(<CookDone cookId={5} />);
        container.addEventListener("pointerdown", parentPointerDown);
        fireEvent.pointerDown(noteField());
        fireEvent.pointerDown(saveButton());
        expect(parentPointerDown).not.toHaveBeenCalled();
    });
});
