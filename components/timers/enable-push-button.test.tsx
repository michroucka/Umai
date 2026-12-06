// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EnablePushButton } from "@/components/timers/enable-push-button";
import { useTimers } from "@/components/timers/timers-provider";
import { subscribeToPush } from "@/lib/push/push-client";

vi.mock("@/components/timers/timers-provider", () => ({ useTimers: vi.fn() }));
vi.mock("@/lib/push/push-client", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/lib/push/push-client")>()),
    subscribeToPush: vi.fn(),
}));

const BUTTON_NAME = "Upozornit i na pozadí";
const getSubscription = vi.fn();
const requestPermission = vi.fn();

function stubBrowser({ permission = "default", supported = true }: { permission?: string; supported?: boolean } = {}) {
    vi.stubGlobal("Notification", { permission, requestPermission });
    if (supported) vi.stubGlobal("PushManager", class {});
    else vi.stubGlobal("PushManager", undefined);
    Object.defineProperty(navigator, "serviceWorker", {
        configurable: true,
        value: { ready: Promise.resolve({ pushManager: { getSubscription } }) },
    });
}

function renderWithKey(pushPublicKey: string | null = "public-key") {
    vi.mocked(useTimers).mockReturnValue({ pushPublicKey } as ReturnType<typeof useTimers>);
    return render(<EnablePushButton />);
}

describe("EnablePushButton", () => {
    beforeEach(() => {
        getSubscription.mockReset().mockResolvedValue(null);
        requestPermission.mockReset().mockResolvedValue("granted");
        vi.mocked(subscribeToPush).mockReset().mockResolvedValue(undefined);
        stubBrowser();
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it("is hidden without a VAPID key", async () => {
        renderWithKey(null);

        await waitFor(() => expect(getSubscription).not.toHaveBeenCalled());
        expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull();
    });

    it("is hidden when push is unsupported", async () => {
        vi.stubGlobal("PushManager", undefined);
        delete (window as { PushManager?: unknown }).PushManager;
        renderWithKey();

        await waitFor(() => expect(getSubscription).not.toHaveBeenCalled());
        expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull();
    });

    it("is hidden when notifications are denied", async () => {
        stubBrowser({ permission: "denied" });
        renderWithKey();

        await waitFor(() => expect(getSubscription).not.toHaveBeenCalled());
        expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull();
    });

    it("is hidden when the browser is already subscribed", async () => {
        getSubscription.mockResolvedValue({});
        renderWithKey();

        await waitFor(() => expect(getSubscription).toHaveBeenCalled());
        expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull();
    });

    it("subscribes and hides after permission is granted", async () => {
        renderWithKey();

        await userEvent.click(await screen.findByRole("button", { name: BUTTON_NAME }));

        expect(requestPermission).toHaveBeenCalled();
        expect(subscribeToPush).toHaveBeenCalledWith("public-key");
        await waitFor(() => expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull());
    });

    it("hides without subscribing when permission is not granted", async () => {
        requestPermission.mockResolvedValue("default");
        renderWithKey();

        await userEvent.click(await screen.findByRole("button", { name: BUTTON_NAME }));

        await waitFor(() => expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull());
        expect(subscribeToPush).not.toHaveBeenCalled();
    });

    it("shows an error when subscribing fails", async () => {
        vi.mocked(subscribeToPush).mockRejectedValue(new Error("boom"));
        vi.spyOn(console, "error").mockImplementation(() => {});
        renderWithKey();

        await userEvent.click(await screen.findByRole("button", { name: BUTTON_NAME }));

        expect((await screen.findByRole("alert")).textContent).toBe("Upozornění se nepovedlo zapnout.");
    });
});
