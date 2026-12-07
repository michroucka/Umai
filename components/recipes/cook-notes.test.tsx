// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { deleteCookNote } from "@/lib/actions/cook-notes";
import { CookNotes } from "@/components/recipes/cook-notes";

vi.mock("@/lib/actions/cook-notes", () => ({ deleteCookNote: vi.fn() }));

beforeEach(() => {
    vi.mocked(deleteCookNote).mockReset();
});

afterEach(cleanup);

const notes = [
    { cookId: 2, cookedAt: "2026-12-06T23:30:00.000Z", note: "Méně soli" },
    { cookId: 1, cookedAt: "2026-11-20T10:00:00.000Z", note: "a\nb" },
];

describe("CookNotes", () => {
    it("renders nothing without notes", () => {
        const { container } = render(<CookNotes notes={[]} />);

        expect(container.innerHTML).toBe("");
    });

    it("lists the notes with their dates in the given order", () => {
        render(<CookNotes notes={notes} />);

        expect(screen.getByRole("heading", { name: "Poznámky na příště" })).toBeTruthy();
        const items = screen.getAllByRole("listitem");
        expect(items[0].textContent).toContain("7. 12. 2026");
        expect(items[0].textContent).toContain("Méně soli");
        expect(items[1].textContent).toContain("20. 11. 2026");
    });

    it("keeps line breaks in a note", () => {
        render(<CookNotes notes={notes} />);

        expect(screen.getByText(/a\s*b/).className).toContain("whitespace-pre-line");
    });

    it("deletes a note and hides it at once", async () => {
        let finish!: () => void;
        vi.mocked(deleteCookNote).mockReturnValue(new Promise<void>((done) => (finish = done)));
        render(<CookNotes notes={notes} />);

        await userEvent.click(screen.getAllByRole("button", { name: "Smazat poznámku" })[0]);

        expect(deleteCookNote).toHaveBeenCalledWith(2);
        expect(screen.queryByText("Méně soli")).toBeNull();
        expect(screen.getAllByRole("listitem")).toHaveLength(1);
        finish();
    });

    it("shows an alert and brings the note back when deleting fails", async () => {
        vi.mocked(deleteCookNote).mockRejectedValue(new Error("offline"));
        render(<CookNotes notes={notes} />);

        await userEvent.click(screen.getAllByRole("button", { name: "Smazat poznámku" })[0]);

        expect((await screen.findByRole("alert")).textContent).toBe("Poznámku se nepodařilo smazat");
        expect(screen.getByText("Méně soli")).toBeTruthy();
        expect(screen.getAllByRole("listitem")).toHaveLength(2);
    });
});
