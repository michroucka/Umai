import { afterEach, describe, expect, it, vi } from "vitest";
import { sendNotification, setVapidDetails } from "web-push";
import { sendPushToDevice } from "@/lib/push/send-push";
import { notifyShareResult } from "@/lib/share/share-notify";

vi.mock("web-push", () => ({ sendNotification: vi.fn(), setVapidDetails: vi.fn() }));
vi.mock("@/lib/push/send-push", () => ({ sendPushToDevice: vi.fn(async () => {}) }));

const payload = { title: "Recept uložen: Guacamole", body: "", url: "/recipes/1", tag: "share-1" };

afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
});

describe("notifyShareResult", () => {
    it("does nothing without VAPID keys", async () => {
        vi.stubEnv("VAPID_SUBJECT", "");

        await notifyShareResult(1, payload);

        expect(sendPushToDevice).not.toHaveBeenCalled();
    });

    it("sends through web-push and configures VAPID only once", async () => {
        vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
        vi.stubEnv("VAPID_PUBLIC_KEY", "public");
        vi.stubEnv("VAPID_PRIVATE_KEY", "private");

        await notifyShareResult(1, payload);
        await notifyShareResult(2, payload);

        expect(setVapidDetails).toHaveBeenCalledTimes(1);
        expect(setVapidDetails).toHaveBeenCalledWith("mailto:test@example.com", "public", "private");
        expect(sendPushToDevice).toHaveBeenCalledTimes(2);

        const send = vi.mocked(sendPushToDevice).mock.calls[0][2];
        const subscription = { endpoint: "https://push.example/1", keys: { p256dh: "a", auth: "b" } };
        await send(subscription, "serialized");
        expect(sendNotification).toHaveBeenCalledWith(
            subscription,
            "serialized",
            expect.objectContaining({ TTL: 600 }),
        );
    });
});
