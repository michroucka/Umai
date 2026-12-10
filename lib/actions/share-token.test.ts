import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { db } from "@/db";
import { devices, pairingCodes, shareTokens } from "@/db/schema";
import { createDeviceShareToken, revokeDeviceShareToken } from "@/lib/actions/share-token";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { findDeviceIdByShareToken, hasShareToken } from "@/lib/share/share-tokens";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let cookieJar: Map<string, string>;

beforeEach(async () => {
    await db.delete(shareTokens);
    await db.delete(devices);
    await db.delete(pairingCodes);

    cookieJar = new Map();
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
});

async function pairDevice(name: string) {
    const { code } = await createPairingCode({});
    const paired = await redeemPairingCode(code, name);
    if (!paired) throw new Error("pairing failed");
    return paired;
}

async function signInAs(name: string) {
    const paired = await pairDevice(name);
    cookieJar.set(DEVICE_COOKIE_NAME, paired.token);
    return paired.device;
}

describe("createDeviceShareToken", () => {
    it("creates a token for the current device only", async () => {
        const other = await pairDevice("Other");
        const current = await signInAs("Current");

        const { token } = await createDeviceShareToken();

        expect(await findDeviceIdByShareToken(token)).toBe(current.id);
        expect(await hasShareToken(other.device.id)).toBe(false);
    });

    it("replaces the previous token", async () => {
        await signInAs("Current");
        const first = await createDeviceShareToken();

        const second = await createDeviceShareToken();

        expect(await findDeviceIdByShareToken(first.token)).toBeNull();
        expect(await findDeviceIdByShareToken(second.token)).not.toBeNull();
    });

    it("sends an unpaired visitor to pairing", async () => {
        await expect(createDeviceShareToken()).rejects.toThrow("NEXT_REDIRECT /pair");
    });
});

describe("revokeDeviceShareToken", () => {
    it("revokes the current device's token and keeps other devices' tokens", async () => {
        const other = await pairDevice("Other");
        cookieJar.set(DEVICE_COOKIE_NAME, other.token);
        const otherToken = (await createDeviceShareToken()).token;
        const current = await signInAs("Current");
        await createDeviceShareToken();

        await revokeDeviceShareToken();

        expect(await hasShareToken(current.id)).toBe(false);
        expect(await findDeviceIdByShareToken(otherToken)).toBe(other.device.id);
    });
});
