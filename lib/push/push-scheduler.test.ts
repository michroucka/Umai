import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys, WebPushError } from "web-push";
import { db } from "@/db";
import { devices, pairingCodes, pushSubscriptions, timerPushes } from "@/db/schema";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { listSubscriptions, replaceTimerPushes, saveSubscription } from "@/lib/push/push-store";
import { startPushScheduler } from "@/lib/push/push-scheduler";
import { sendDueTimerPushes } from "@/lib/push/send-push";

const now = new Date("2026-12-06T12:00:00Z");

beforeEach(async () => {
    await db.delete(timerPushes);
    await db.delete(pushSubscriptions);
    await db.delete(devices);
    await db.delete(pairingCodes);
});

afterEach(() => {
    Reflect.deleteProperty(globalThis, Symbol.for("umai.pushSchedulerStarted"));
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

async function pairNewDevice(name: string) {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, name);
    if (!paired) throw new Error("pairing failed");
    return paired.device;
}

function keysFor(endpoint: string) {
    return { endpoint, p256dh: `p256dh-${endpoint}`, auth: `auth-${endpoint}` };
}

function pushFor(timerId: number, sendAt: Date) {
    return { timerId, sendAt, title: `Timer ${timerId}`, body: "Hotovo", url: "/recipes/1" };
}

describe("sendDueTimerPushes", () => {
    it("sends each due push to every subscription of its device", async () => {
        const phone = await pairNewDevice("Telefon");
        await saveSubscription(phone.id, keysFor("https://push.example/a"));
        await saveSubscription(phone.id, keysFor("https://push.example/b"));
        await replaceTimerPushes(phone.id, [pushFor(7, new Date(now.getTime() - 1000))], now);
        const send = vi.fn().mockResolvedValue({});

        const taken = await sendDueTimerPushes(now, send);

        expect(taken).toBe(1);
        expect(send).toHaveBeenCalledTimes(2);
        const endpoints = send.mock.calls.map(([subscription]) => subscription.endpoint).sort();
        expect(endpoints).toEqual(["https://push.example/a", "https://push.example/b"]);
        expect(JSON.parse(send.mock.calls[0][1])).toEqual({
            title: "Timer 7",
            body: "Hotovo",
            url: "/recipes/1",
            tag: "timer-7",
        });
        expect(send.mock.calls[0][0].keys).toEqual({
            p256dh: expect.stringContaining("p256dh-"),
            auth: expect.stringContaining("auth-"),
        });
    });

    it("does not send pushes that are not due yet", async () => {
        const phone = await pairNewDevice("Telefon");
        await saveSubscription(phone.id, keysFor("https://push.example/a"));
        await replaceTimerPushes(phone.id, [pushFor(1, new Date(now.getTime() + 60_000))], now);
        const send = vi.fn().mockResolvedValue({});

        const taken = await sendDueTimerPushes(now, send);

        expect(taken).toBe(0);
        expect(send).not.toHaveBeenCalled();
    });

    it("sends pushes that became due while the server was down", async () => {
        const phone = await pairNewDevice("Telefon");
        await saveSubscription(phone.id, keysFor("https://push.example/a"));
        const tenMinutesAgo = new Date(now.getTime() - 10 * 60_000);
        await db.insert(timerPushes).values({ deviceId: phone.id, ...pushFor(3, tenMinutesAgo) });
        const send = vi.fn().mockResolvedValue({});

        await sendDueTimerPushes(now, send);
        await sendDueTimerPushes(now, send);

        expect(send).toHaveBeenCalledTimes(1);
    });

    it("deletes a subscription the push service reports as gone", async () => {
        const phone = await pairNewDevice("Telefon");
        const goneEndpoint = "https://push.example/gone";
        await saveSubscription(phone.id, keysFor(goneEndpoint));
        await saveSubscription(phone.id, keysFor("https://push.example/alive"));
        await replaceTimerPushes(phone.id, [pushFor(1, new Date(now.getTime() - 1000))], now);
        const send = vi.fn(async (subscription: { endpoint: string }) => {
            if (subscription.endpoint === goneEndpoint) {
                throw new WebPushError("gone", 410, {}, "", goneEndpoint);
            }
        });

        await sendDueTimerPushes(now, send);

        const remaining = (await listSubscriptions(phone.id)).map((subscription) => subscription.endpoint);
        expect(remaining).toEqual(["https://push.example/alive"]);
    });

    it("keeps sending to other subscriptions when one fails with another error", async () => {
        const phone = await pairNewDevice("Telefon");
        const failingEndpoint = "https://push.example/failing";
        await saveSubscription(phone.id, keysFor(failingEndpoint));
        await saveSubscription(phone.id, keysFor("https://push.example/alive"));
        await replaceTimerPushes(phone.id, [pushFor(1, new Date(now.getTime() - 1000))], now);
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const send = vi.fn(async (subscription: { endpoint: string }) => {
            if (subscription.endpoint === failingEndpoint) {
                throw new WebPushError("boom", 500, {}, "", failingEndpoint);
            }
        });

        await sendDueTimerPushes(now, send);

        expect(send).toHaveBeenCalledTimes(2);
        expect(consoleError).toHaveBeenCalled();
        expect(await listSubscriptions(phone.id)).toHaveLength(2);
    });
});

describe("startPushScheduler", () => {
    it("does nothing without VAPID keys", async () => {
        vi.stubEnv("VAPID_SUBJECT", "");
        vi.stubEnv("VAPID_PUBLIC_KEY", "");
        vi.stubEnv("VAPID_PRIVATE_KEY", "");
        vi.useFakeTimers();
        const setInterval = vi.spyOn(globalThis, "setInterval");

        startPushScheduler(10);
        await vi.advanceTimersByTimeAsync(100);

        expect(setInterval).not.toHaveBeenCalled();
    });

    it("does not throw on malformed VAPID keys", async () => {
        vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
        vi.stubEnv("VAPID_PUBLIC_KEY", "too-short");
        vi.stubEnv("VAPID_PRIVATE_KEY", "too-short");
        vi.useFakeTimers();
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const setInterval = vi.spyOn(globalThis, "setInterval");

        expect(() => startPushScheduler(10)).not.toThrow();
        await vi.advanceTimersByTimeAsync(100);

        expect(setInterval).not.toHaveBeenCalled();
        expect(consoleError).toHaveBeenCalledTimes(1);
    });

    it("starts only once", () => {
        const keys = generateVAPIDKeys();
        vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
        vi.stubEnv("VAPID_PUBLIC_KEY", keys.publicKey);
        vi.stubEnv("VAPID_PRIVATE_KEY", keys.privateKey);
        vi.useFakeTimers();
        const setInterval = vi.spyOn(globalThis, "setInterval");

        startPushScheduler(10);
        startPushScheduler(10);

        expect(setInterval).toHaveBeenCalledTimes(1);
    });
});
