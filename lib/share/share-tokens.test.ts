import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { devices, shareTokens } from "@/db/schema";
import { createShareToken, findDeviceIdByShareToken, hasShareToken, revokeShareToken } from "@/lib/share/share-tokens";

beforeEach(async () => {
    await db.delete(devices);
});

async function createDevice(name = "Pixel 8") {
    const [device] = await db
        .insert(devices)
        .values({ name, tokenHash: `hash-${name}-${Math.random()}` })
        .returning();
    return device.id;
}

describe("share tokens", () => {
    it("creates a token that resolves to its device", async () => {
        const deviceId = await createDevice();
        const token = await createShareToken(deviceId);

        expect(await findDeviceIdByShareToken(token)).toBe(deviceId);
        expect(await hasShareToken(deviceId)).toBe(true);
    });

    it("a second token replaces the first", async () => {
        const deviceId = await createDevice();
        const first = await createShareToken(deviceId);
        const second = await createShareToken(deviceId);

        expect(await findDeviceIdByShareToken(first)).toBeNull();
        expect(await findDeviceIdByShareToken(second)).toBe(deviceId);
    });

    it("revoke removes the token", async () => {
        const deviceId = await createDevice();
        const token = await createShareToken(deviceId);

        await revokeShareToken(deviceId);

        expect(await findDeviceIdByShareToken(token)).toBeNull();
        expect(await hasShareToken(deviceId)).toBe(false);
    });

    it("unknown token -> null", async () => {
        expect(await findDeviceIdByShareToken("nope")).toBeNull();
    });

    it("stores only a hash", async () => {
        const deviceId = await createDevice();
        const token = await createShareToken(deviceId);

        const [row] = await db.select().from(shareTokens).where(eq(shareTokens.deviceId, deviceId));
        expect(row.tokenHash).not.toBe(token);
        expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("updates lastUsedAt when the token is used", async () => {
        const deviceId = await createDevice();
        const token = await createShareToken(deviceId);

        await findDeviceIdByShareToken(token);

        const [row] = await db.select().from(shareTokens).where(eq(shareTokens.deviceId, deviceId));
        expect(row.lastUsedAt).toBeInstanceOf(Date);
    });

    it("revoking the device removes its token", async () => {
        const deviceId = await createDevice();
        await createShareToken(deviceId);

        await db.delete(devices).where(eq(devices.id, deviceId));

        expect(await hasShareToken(deviceId)).toBe(false);
    });
});
