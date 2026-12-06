// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { savePushSubscription } from "@/lib/actions/save-push-subscription";
import { healPushSubscription, subscribeToPush, timersToNotify, urlBase64ToUint8Array } from "@/lib/push/push-client";
import type { Timer } from "@/lib/timers/timer-storage";

vi.mock("@/lib/actions/save-push-subscription", () => ({ savePushSubscription: vi.fn() }));

const recipe = { id: 1, name: "Guláš" };

function timer(id: number, snapshot: Timer["snapshot"]): Timer {
    return { id, label: "10 min", durationMs: 600_000, recipe, snapshot };
}

describe("urlBase64ToUint8Array", () => {
    it("decodes a base64url VAPID key", () => {
        expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([251, 255]);
    });
});

describe("timersToNotify", () => {
    it("keeps only running timers with their remaining time", () => {
        const timers = [
            timer(1, { status: "running", endsAt: 15_000 }),
            timer(2, { status: "paused", remainingMs: 5_000 }),
            timer(3, { status: "idle" }),
            timer(4, { status: "finished" }),
        ];

        expect(timersToNotify(timers, 10_000)).toEqual([{ id: 1, label: "10 min", recipe, remainingMs: 5_000 }]);
    });

    it("leaves out a running timer whose end time has passed", () => {
        const notified = timersToNotify([timer(1, { status: "running", endsAt: 1_000 })], 10_000);

        expect(notified).toEqual([]);
    });
});

describe("healPushSubscription", () => {
    const subscriptionJson = { endpoint: "https://push.example/abc", keys: { p256dh: "p", auth: "a" } };
    const subscription = { toJSON: () => subscriptionJson };
    const getSubscription = vi.fn();
    const subscribe = vi.fn();

    function stubBrowser(permission: NotificationPermission) {
        vi.stubGlobal("Notification", { permission });
        vi.stubGlobal("PushManager", class {});
        Object.defineProperty(navigator, "serviceWorker", {
            configurable: true,
            value: { ready: Promise.resolve({ pushManager: { getSubscription, subscribe } }) },
        });
    }

    beforeEach(() => {
        getSubscription.mockReset();
        subscribe.mockReset().mockResolvedValue(subscription);
        vi.mocked(savePushSubscription).mockReset().mockResolvedValue({});
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        Reflect.deleteProperty(navigator, "serviceWorker");
    });

    it("re-saves an existing subscription on mount", async () => {
        stubBrowser("granted");
        getSubscription.mockResolvedValue(subscription);

        await healPushSubscription("-_8");

        expect(savePushSubscription).toHaveBeenCalledWith({
            endpoint: "https://push.example/abc",
            p256dh: "p",
            auth: "a",
        });
        expect(subscribe).not.toHaveBeenCalled();
    });

    it("subscribes again when permission is granted but the subscription is gone", async () => {
        stubBrowser("granted");
        getSubscription.mockResolvedValue(null);

        await healPushSubscription("-_8");

        expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: expect.any(Uint8Array) });
        expect(savePushSubscription).toHaveBeenCalledOnce();
    });

    it("subscribeToPush throws when the server rejects the subscription", async () => {
        stubBrowser("granted");
        getSubscription.mockResolvedValue(subscription);
        vi.mocked(savePushSubscription).mockResolvedValue({ error: "Neplatné" });

        await expect(subscribeToPush("-_8")).rejects.toThrow("Neplatné");
    });

    it("does nothing without granted permission", async () => {
        stubBrowser("default");

        await healPushSubscription("-_8");

        expect(getSubscription).not.toHaveBeenCalled();
        expect(savePushSubscription).not.toHaveBeenCalled();
    });
});
