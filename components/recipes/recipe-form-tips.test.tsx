// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FormTips, ImportTips } from "@/components/recipes/recipe-form-tips";

afterEach(cleanup);

describe("ImportTips", () => {
    it("explains which links import well for the link source", () => {
        render(<ImportTips source="link" />);

        expect(screen.getByRole("heading", { name: "Které odkazy fungují" })).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Jakýkoli text" })).toBeNull();
    });

    it("explains that any text works for the text source", () => {
        render(<ImportTips source="text" />);

        expect(screen.getByRole("heading", { name: "Jakýkoli text" })).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Které odkazy fungují" })).toBeNull();
    });

    it("gives an example of the extra instructions for both sources", () => {
        const { rerender } = render(<ImportTips source="link" />);
        expect(screen.getByRole("heading", { name: "Doplňující pokyny" })).toBeTruthy();

        rerender(<ImportTips source="text" />);
        expect(screen.getByRole("heading", { name: "Doplňující pokyny" })).toBeTruthy();
    });
});

describe("FormTips", () => {
    it("shows how to write amounts that scale with portions", () => {
        render(<FormTips />);

        expect(screen.getByRole("heading", { name: "Množství, která se přepočítají" })).toBeTruthy();
        expect(screen.getByText("{500 g}")).toBeTruthy();
    });

    it("covers units and ingredient order", () => {
        render(<FormTips />);

        expect(screen.getByRole("heading", { name: "Jednotky" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Pořadí" })).toBeTruthy();
    });
});
