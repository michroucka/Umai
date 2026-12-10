import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { devices, recipes, shareImports } from "@/db/schema";
import {
    enqueueShareImport,
    findRecipeBySourceUrl,
    listRecentShareImports,
    recoverInterruptedShareImports,
    takeNextShareImport,
} from "@/lib/share/share-imports";

beforeEach(async () => {
    await db.delete(shareImports);
    await db.delete(recipes);
    await db.delete(devices);
});

async function createDevice(name = "Pixel 8") {
    const [device] = await db
        .insert(devices)
        .values({ name, tokenHash: `hash-${name}-${Math.random()}` })
        .returning();
    return device.id;
}

async function enqueueAndGetId(deviceId: number, url: string) {
    const result = await enqueueShareImport(deviceId, new URL(url));
    if (result.kind === "duplicate") throw new Error("unexpected duplicate");
    return result.id;
}

describe("share import queue", () => {
    it("queues a new URL", async () => {
        const deviceId = await createDevice();

        const result = await enqueueShareImport(deviceId, new URL("https://example.com/recept"));

        expect(result.kind).toBe("queued");
        const [row] = await db.select().from(shareImports);
        expect(row).toMatchObject({
            deviceId,
            url: "https://example.com/recept",
            status: "queued",
            attempts: 0,
        });
    });

    it("same device and URL while queued -> pending, no second row", async () => {
        const deviceId = await createDevice();
        const first = await enqueueShareImport(deviceId, new URL("https://example.com/recept"));

        const second = await enqueueShareImport(deviceId, new URL("https://example.com/recept"));

        expect(second).toEqual({ kind: "pending", id: (first as { id: number }).id });
        expect(await db.select().from(shareImports)).toHaveLength(1);
    });

    it("same URL with tracking params counts as the same", async () => {
        const deviceId = await createDevice();
        await enqueueShareImport(deviceId, new URL("https://www.instagram.com/reel/abc/?igsh=xyz"));

        const second = await enqueueShareImport(deviceId, new URL("https://www.instagram.com/reel/abc/"));

        expect(second.kind).toBe("pending");
        expect(await db.select().from(shareImports)).toHaveLength(1);
    });

    it("URL of an existing recipe -> duplicate with its id and name", async () => {
        const deviceId = await createDevice();
        const [recipe] = await db
            .insert(recipes)
            .values({ name: "Guacamole", portions: 2, sourceUrl: "https://example.com/recept" })
            .returning();

        const result = await enqueueShareImport(deviceId, new URL("https://example.com/recept"));

        expect(result).toEqual({ kind: "duplicate", recipeId: recipe.id, recipeName: "Guacamole" });
        expect(await db.select().from(shareImports)).toHaveLength(0);
    });

    it("finds a recipe by its source URL", async () => {
        const [recipe] = await db
            .insert(recipes)
            .values({ name: "Guacamole", portions: 2, sourceUrl: "https://example.com/recept" })
            .returning();

        expect(await findRecipeBySourceUrl("https://example.com/recept")).toEqual({
            id: recipe.id,
            name: "Guacamole",
        });
        expect(await findRecipeBySourceUrl("https://example.com/jiny")).toBeNull();
    });

    it("takes the oldest queued job and marks it processing", async () => {
        const deviceId = await createDevice();
        const olderId = await enqueueAndGetId(deviceId, "https://example.com/a");
        await enqueueAndGetId(deviceId, "https://example.com/b");

        const taken = await takeNextShareImport();

        expect(taken).toMatchObject({ id: olderId, status: "processing", attempts: 1 });
        const [row] = await db.select().from(shareImports).where(eq(shareImports.id, olderId));
        expect(row.status).toBe("processing");
    });

    it("takeNext returns null when nothing is queued", async () => {
        expect(await takeNextShareImport()).toBeNull();
    });

    it("recover requeues a job interrupted once and fails one interrupted twice", async () => {
        const deviceId = await createDevice();
        const interruptedOnce = await enqueueAndGetId(deviceId, "https://example.com/a");
        const interruptedTwice = await enqueueAndGetId(deviceId, "https://example.com/b");
        await db
            .update(shareImports)
            .set({ status: "processing", attempts: 1 })
            .where(eq(shareImports.id, interruptedOnce));
        await db
            .update(shareImports)
            .set({ status: "processing", attempts: 2 })
            .where(eq(shareImports.id, interruptedTwice));

        const failedJobs = await recoverInterruptedShareImports();

        expect(failedJobs).toEqual([
            expect.objectContaining({ id: interruptedTwice, deviceId, status: "failed", url: "https://example.com/b" }),
        ]);
        const [requeued] = await db.select().from(shareImports).where(eq(shareImports.id, interruptedOnce));
        expect(requeued.status).toBe("queued");
        const [failed] = await db.select().from(shareImports).where(eq(shareImports.id, interruptedTwice));
        expect(failed.status).toBe("failed");
        expect(failed.error).toBe("Zpracování bylo přerušeno.");
        expect(failed.finishedAt).toBeInstanceOf(Date);
    });

    it("listRecent returns this device's jobs newest first with the recipe name", async () => {
        const deviceId = await createDevice();
        const otherDeviceId = await createDevice("iPhone");
        const [recipe] = await db.insert(recipes).values({ name: "Guacamole", portions: 2 }).returning();
        const olderId = await enqueueAndGetId(deviceId, "https://example.com/a");
        const newerId = await enqueueAndGetId(deviceId, "https://example.com/b");
        await enqueueAndGetId(otherDeviceId, "https://example.com/c");
        await db.update(shareImports).set({ status: "done", recipeId: recipe.id }).where(eq(shareImports.id, olderId));

        const recent = await listRecentShareImports(deviceId);

        expect(recent.map((item) => item.id)).toEqual([newerId, olderId]);
        expect(recent[0].recipeName).toBeNull();
        expect(recent[1].recipeName).toBe("Guacamole");
    });
});
