// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeTagsField } from "@/components/recipes/recipe-tags-field";
import { MAX_TAGS_PER_RECIPE } from "@/lib/recipes/tag-names";

afterEach(cleanup);

const existingTags = ["Polévka", "Pečení", "Česká", "Asie"];

function StatefulTagsField({ initialTags }: { initialTags: string[] }) {
    const [tags, setTags] = useState(initialTags);
    return (
        <>
            <RecipeTagsField value={tags} onChange={setTags} suggestions={existingTags} />
            <output data-testid="tags">{JSON.stringify(tags)}</output>
        </>
    );
}

function renderField(initialTags: string[] = []) {
    const user = userEvent.setup();
    render(<StatefulTagsField initialTags={initialTags} />);
    return user;
}

function selectedTags() {
    return JSON.parse(screen.getByTestId("tags").textContent!);
}

function tagInput() {
    return screen.getByRole("textbox", { name: "Přidat štítek" });
}

function suggestionNames() {
    const suggestions = screen.queryByRole("group", { name: "Návrhy štítků" });
    if (!suggestions) return [];
    return within(suggestions)
        .getAllByRole("button")
        .map((button) => button.textContent);
}

describe("RecipeTagsField", () => {
    it("adds the typed tag on Enter and shows it as a removable chip", async () => {
        const user = renderField();

        await user.type(tagInput(), "Česká{Enter}");

        expect(selectedTags()).toEqual(["Česká"]);
        expect(screen.getByRole("button", { name: "Odebrat štítek Česká" })).toBeTruthy();
        expect(tagInput()).toHaveProperty("value", "");
    });

    it("adds the typed tag on a comma", async () => {
        const user = renderField();

        await user.type(tagInput(), "rychlovka,");

        expect(selectedTags()).toEqual(["Rychlovka"]);
        expect(tagInput()).toHaveProperty("value", "");
    });

    it("adds every tag of a pasted comma list, even when it is longer than one tag", async () => {
        const user = renderField();

        await user.click(tagInput());
        await user.paste("Polévka, Česká, Rychlovka, Asie");
        expect(selectedTags()).toEqual(["Polévka", "Česká", "Rychlovka"]);

        await user.keyboard("{Enter}");
        expect(selectedTags()).toEqual(["Polévka", "Česká", "Rychlovka", "Asie"]);
    });

    it("blocks the form submit on Enter that confirms a composition, without adding the tag", async () => {
        const user = renderField();
        await user.type(tagInput(), "Česká");

        const notPrevented = fireEvent.keyDown(tagInput(), { key: "Enter", isComposing: true });

        expect(notPrevented).toBe(false);
        expect(selectedTags()).toEqual([]);
        expect(tagInput()).toHaveProperty("value", "Česká");
    });

    it("adds nothing when the typed tag differs from a selected one only in case and accents", async () => {
        const user = renderField(["Česká"]);

        await user.type(tagInput(), "ceska{Enter}");

        expect(selectedTags()).toEqual(["Česká"]);
    });

    it("reuses the spelling of an existing tag", async () => {
        const user = renderField();

        await user.type(tagInput(), "polevka{Enter}");

        expect(selectedTags()).toEqual(["Polévka"]);
    });

    it("adds a clicked suggestion and stops suggesting it", async () => {
        const user = renderField();

        await user.click(screen.getByRole("button", { name: "Polévka" }));

        expect(selectedTags()).toEqual(["Polévka"]);
        expect(suggestionNames()).not.toContain("Polévka");
    });

    it("suggests only the existing tags matching the typed text", async () => {
        const user = renderField();

        await user.type(tagInput(), "pol");

        expect(suggestionNames()).toEqual(["Polévka"]);
    });

    it("adds only the clicked suggestion, not the text typed before it", async () => {
        const user = renderField();

        await user.type(tagInput(), "pol");
        await user.click(screen.getByRole("button", { name: "Polévka" }));

        expect(selectedTags()).toEqual(["Polévka"]);
        expect(tagInput()).toHaveProperty("value", "");
    });

    it("removes the tag whose remove button was clicked", async () => {
        const user = renderField(["Polévka", "Česká"]);

        await user.click(screen.getByRole("button", { name: "Odebrat štítek Polévka" }));

        expect(selectedTags()).toEqual(["Česká"]);
    });

    it("removes the last tag on Backspace in the empty input", async () => {
        const user = renderField(["Polévka", "Česká"]);

        await user.type(tagInput(), "{Backspace}");

        expect(selectedTags()).toEqual(["Polévka"]);
    });

    it("hides the input and suggestions once the recipe has the most tags allowed", () => {
        renderField(Array.from({ length: MAX_TAGS_PER_RECIPE }, (_, index) => `Štítek ${index + 1}`));

        expect(screen.queryByRole("textbox", { name: "Přidat štítek" })).toBeNull();
        expect(suggestionNames()).toEqual([]);
    });
});
