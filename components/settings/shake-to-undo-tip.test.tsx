// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ShakeToUndoTip } from "@/components/settings/shake-to-undo-tip";

afterEach(cleanup);

describe("ShakeToUndoTip", () => {
    it("tells where iOS turns off shake to undo", () => {
        render(<ShakeToUndoTip />);

        expect(screen.getByRole("heading", { name: "iPhone" })).toBeTruthy();
        expect(screen.getByText(/Accessibility -> Touch -> Shake to Undo/)).toBeTruthy();
    });
});
