// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShareSettings, type ShareImportListItem } from "@/components/settings/share-settings";
import { createDeviceShareToken, revokeDeviceShareToken } from "@/lib/actions/share-token";

vi.mock("@/lib/actions/share-token", () => ({
    createDeviceShareToken: vi.fn(),
    revokeDeviceShareToken: vi.fn(),
}));
vi.mock("@/components/timers/enable-push-button", () => ({
    EnablePushButton: () => <button>Upozornit i na pozadí</button>,
}));

const createTokenMock = vi.mocked(createDeviceShareToken);
const revokeTokenMock = vi.mocked(revokeDeviceShareToken);

beforeEach(() => {
    createTokenMock.mockReset();
    revokeTokenMock.mockReset();
    createTokenMock.mockResolvedValue({ token: "secret-token-value" });
    revokeTokenMock.mockResolvedValue();
});

afterEach(cleanup);

function renderSettings(
    props: Partial<{ hasToken: boolean; hasPushSubscription: boolean; imports: ShareImportListItem[] }> = {},
) {
    render(
        <ShareSettings origin="https://umai.example.cz" hasToken={false} hasPushSubscription imports={[]} {...props} />,
    );
}

function shareImport(overrides: Partial<ShareImportListItem>): ShareImportListItem {
    return {
        id: 1,
        status: "queued",
        url: "https://example.com/recipe",
        recipeId: null,
        recipeName: null,
        error: null,
        ...overrides,
    };
}

describe("token", () => {
    it("shows the token after creating it and switches the button to creating a new one", async () => {
        renderSettings();

        await userEvent.click(screen.getByRole("button", { name: "Vytvořit token" }));

        expect(await screen.findByText("secret-token-value")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Zkopírovat token" })).toBeTruthy();
        // The token shows before the transition ends; until then the spinner adds "Loading" to the button name.
        expect(await screen.findByRole("button", { name: "Vytvořit nový token" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Zrušit token" })).toBeTruthy();
    });

    it("offers a new token and revoking when one exists, without showing it", () => {
        renderSettings({ hasToken: true });

        expect(screen.getByRole("button", { name: "Vytvořit nový token" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Zrušit token" })).toBeTruthy();
        expect(screen.queryByLabelText("Token")).toBeNull();
    });

    it("hides the token and the revoke button after revoking", async () => {
        renderSettings();
        await userEvent.click(screen.getByRole("button", { name: "Vytvořit token" }));
        await screen.findByText("secret-token-value");

        await userEvent.click(screen.getByRole("button", { name: "Zrušit token" }));

        await waitFor(() => expect(screen.queryByText("secret-token-value")).toBeNull());
        expect(screen.queryByRole("button", { name: "Zrušit token" })).toBeNull();
        // the token can disappear while the transition is still pending and the spinner ("Loading") is in the button name
        expect(await screen.findByRole("button", { name: "Vytvořit token" })).toBeTruthy();
    });
});

describe("guide", () => {
    it("shows the endpoint on the given origin", () => {
        renderSettings();

        expect(screen.getByText("https://umai.example.cz/api/share")).toBeTruthy();
    });
});

describe("push warning", () => {
    it("is shown with the enable button when the device has no push subscription", () => {
        renderSettings({ hasPushSubscription: false });

        expect(screen.getByText("Upozornění nejsou zapnutá")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Upozornit i na pozadí" })).toBeTruthy();
    });

    it("is hidden when the device has a push subscription", () => {
        renderSettings({ hasPushSubscription: true });

        expect(screen.queryByText("Upozornění nejsou zapnutá")).toBeNull();
    });
});

describe("recent imports", () => {
    it("shows each status", () => {
        renderSettings({
            imports: [
                shareImport({ id: 1, status: "queued" }),
                shareImport({ id: 2, status: "processing" }),
                shareImport({ id: 3, status: "done", recipeId: 7, recipeName: "Guacamole" }),
                shareImport({ id: 4, status: "done", recipeId: null }),
                shareImport({ id: 5, status: "failed", error: "Stránka neobsahuje recept." }),
            ],
        });

        expect(screen.getByText("Ve frontě")).toBeTruthy();
        expect(screen.getByText("Zpracovává se")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Guacamole" }).getAttribute("href")).toBe("/recipes/7");
        expect(screen.getByText("Recept smazán")).toBeTruthy();
        expect(screen.getByText("Stránka neobsahuje recept.")).toBeTruthy();
    });

    it("says nothing was shared yet when the list is empty", () => {
        renderSettings();

        expect(screen.getByText("Zatím nic nebylo sdíleno.")).toBeTruthy();
    });
});
