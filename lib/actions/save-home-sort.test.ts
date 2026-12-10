import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { devices, pairingCodes } from "@/db/schema";
import { saveHomeSort } from "@/lib/actions/save-home-sort";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function mockDeviceCookie(token: string | undefined) {
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name === DEVICE_COOKIE_NAME && token ? { name, value: token } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

async function pairDevice(name: string) {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, name);
    if (!paired) throw new Error("pairing failed");
    return paired;
}

async function homeSortOf(deviceId: number) {
    const device = await db.query.devices.findFirst({ where: eq(devices.id, deviceId) });
    return device?.homeSort;
}

beforeEach(async () => {
    await db.delete(devices);
    await db.delete(pairingCodes);
    vi.mocked(revalidatePath).mockClear();
});

describe("saveHomeSort", () => {
    it("remembers the sort for the current device only", async () => {
        const kitchen = await pairDevice("Kuchyně");
        const phone = await pairDevice("Telefon");
        mockDeviceCookie(kitchen.token);

        await saveHomeSort("cooked");

        expect(await homeSortOf(kitchen.device.id)).toBe("cooked");
        expect(await homeSortOf(phone.device.id)).toBe("name");
        expect(revalidatePath).toHaveBeenCalledWith("/");
    });

    it("refuses an unknown sort and changes nothing", async () => {
        const kitchen = await pairDevice("Kuchyně");
        mockDeviceCookie(kitchen.token);

        await expect(saveHomeSort("rating")).rejects.toThrow();
        expect(await homeSortOf(kitchen.device.id)).toBe("name");
    });

    it("rejects a request without a paired device", async () => {
        mockDeviceCookie(undefined);
        await expect(saveHomeSort("newest")).rejects.toThrow("NEXT_REDIRECT");
    });
});
