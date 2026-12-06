import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { db } from "@/db";
import { devices, pairingCodes, pushSubscriptions } from "@/db/schema";
import { deletePushSubscription } from "@/lib/actions/delete-push-subscription";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { listSubscriptions, saveSubscription } from "@/lib/push/push-store";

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

async function pairDevice(name: string) {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, name);
    if (!paired) throw new Error("pairing failed");
    return paired;
}

describe("deletePushSubscription", () => {
    it("redirects to /pair without a device", async () => {
        await expect(deletePushSubscription("https://push.example.com/abc")).rejects.toThrow("NEXT_REDIRECT /pair");
    });

    it("deletes only the current device's subscription", async () => {
        const mine = await pairDevice("Můj telefon");
        const other = await pairDevice("Cizí telefon");
        cookieJar.set(DEVICE_COOKIE_NAME, mine.token);
        const keys = { p256dh: "key", auth: "secret" };
        await saveSubscription(mine.device.id, { endpoint: "https://push.example.com/mine", ...keys });
        await saveSubscription(other.device.id, { endpoint: "https://push.example.com/other", ...keys });

        await deletePushSubscription("https://push.example.com/mine");
        await deletePushSubscription("https://push.example.com/other");

        expect(await listSubscriptions(mine.device.id)).toEqual([]);
        expect(await listSubscriptions(other.device.id)).toHaveLength(1);
    });
});
