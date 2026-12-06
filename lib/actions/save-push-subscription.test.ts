import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { db } from "@/db";
import { devices, pairingCodes, pushSubscriptions } from "@/db/schema";
import { savePushSubscription } from "@/lib/actions/save-push-subscription";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { listSubscriptions } from "@/lib/push/push-store";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));

let cookieJar: Map<string, string>;

beforeEach(async () => {
    await db.delete(pushSubscriptions);
    await db.delete(devices);
    await db.delete(pairingCodes);

    cookieJar = new Map();
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
});

async function signIn(name: string) {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, name);
    if (!paired) throw new Error("pairing failed");
    cookieJar.set(DEVICE_COOKIE_NAME, paired.token);
    return paired.device;
}

const validSubscription = { endpoint: "https://push.example.com/abc", p256dh: "key", auth: "secret" };

describe("savePushSubscription", () => {
    it("redirects to /pair without a device", async () => {
        await expect(savePushSubscription(validSubscription)).rejects.toThrow("NEXT_REDIRECT /pair");
    });

    it("saves a valid subscription for the current device", async () => {
        const device = await signIn("Telefon");

        const result = await savePushSubscription(validSubscription);

        expect(result.error).toBeUndefined();
        expect(await listSubscriptions(device.id)).toEqual([validSubscription]);
    });

    it("rejects an http endpoint", async () => {
        const device = await signIn("Telefon");

        const result = await savePushSubscription({ ...validSubscription, endpoint: "http://push.example.com/abc" });

        expect(result.error).toBe("Neplatné přihlášení k notifikacím.");
        expect(await listSubscriptions(device.id)).toEqual([]);
    });
});
