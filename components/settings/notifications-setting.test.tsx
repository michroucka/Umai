// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationsSetting } from "@/components/settings/notifications-setting";
import { usePushNotifications, type PushStatus } from "@/components/timers/use-push-notifications";

vi.mock("@/components/timers/use-push-notifications", () => ({ usePushNotifications: vi.fn() }));

const enable = vi.fn();
const ENABLE_BUTTON = { name: "Zapnout upozornění" };

function renderWithStatus(status: PushStatus, failed = false) {
    vi.mocked(usePushNotifications).mockReturnValue({ status, failed, enable });
    render(<NotificationsSetting />);
}

afterEach(() => {
    cleanup();
    enable.mockReset();
});

describe("NotificationsSetting", () => {
    it("offers the enable button when notifications are off", async () => {
        renderWithStatus("available");

        expect(screen.getByText("Upozornění nejsou zapnutá")).toBeTruthy();
        await userEvent.click(screen.getByRole("button", ENABLE_BUTTON));
        expect(enable).toHaveBeenCalled();
    });

    it("offers the button again after the prompt was dismissed", () => {
        renderWithStatus("dismissed");

        expect(screen.getByRole("button", ENABLE_BUTTON)).toBeTruthy();
    });

    it.each<[PushStatus, string]>([
        ["enabled", "Upozornění jsou zapnutá"],
        ["blocked", "Upozornění jsou zablokovaná"],
        ["unsupported", "Upozornění tady nejdou zapnout"],
    ])("explains the %s state without a button", (status, title) => {
        renderWithStatus(status);

        expect(screen.getByText(title)).toBeTruthy();
        expect(screen.queryByRole("button", ENABLE_BUTTON)).toBeNull();
    });

    it("shows an error when enabling failed", () => {
        renderWithStatus("available", true);

        expect(screen.getByRole("alert").textContent).toBe("Upozornění se nepovedlo zapnout.");
    });
});
