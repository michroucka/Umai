import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { shareTokens } from "@/db/schema";

export async function createShareToken(deviceId: number): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hash(token);

    await db
        .insert(shareTokens)
        .values({ deviceId, tokenHash })
        .onConflictDoUpdate({
            target: shareTokens.deviceId,
            set: { tokenHash, createdAt: new Date(), lastUsedAt: null },
        });

    return token;
}

export async function findDeviceIdByShareToken(token: string): Promise<number | null> {
    const [row] = await db
        .update(shareTokens)
        .set({ lastUsedAt: new Date() })
        .where(eq(shareTokens.tokenHash, hash(token)))
        .returning({ deviceId: shareTokens.deviceId });

    return row?.deviceId ?? null;
}

export async function revokeShareToken(deviceId: number): Promise<void> {
    await db.delete(shareTokens).where(eq(shareTokens.deviceId, deviceId));
}

export async function hasShareToken(deviceId: number): Promise<boolean> {
    const [row] = await db
        .select({ id: shareTokens.id })
        .from(shareTokens)
        .where(eq(shareTokens.deviceId, deviceId))
        .limit(1);

    return row !== undefined;
}

function hash(value: string) {
    return createHash("sha256").update(value).digest("hex");
}
