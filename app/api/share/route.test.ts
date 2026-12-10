import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/share/route";
import { db } from "@/db";
import { devices, pairingCodes, recipes, shareImports } from "@/db/schema";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { notifyShareResult } from "@/lib/share/share-notify";
import { createShareToken } from "@/lib/share/share-tokens";

vi.mock("@/lib/share/share-notify", () => ({ notifyShareResult: vi.fn(async () => {}) }));

beforeEach(async () => {
    vi.mocked(notifyShareResult).mockClear();
    await db.delete(shareImports);
    await db.delete(recipes);
    await db.delete(devices);
    await db.delete(pairingCodes);
});

async function pairedDeviceToken() {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, "Telefon");
    if (!paired) throw new Error("pairing failed");
    return { deviceId: paired.device.id, token: await createShareToken(paired.device.id) };
}

function share(body: unknown, token?: string) {
    return POST(
        new Request("https://umai.example/api/share", {
            method: "POST",
            headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
            body: typeof body === "string" ? body : JSON.stringify(body),
        }),
    );
}

describe("POST /api/share", () => {
    it("answers 401 without a token", async () => {
        const response = await share({ url: "https://example.com/recept" });

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ message: "Neplatný token." });
    });

    it("answers 401 for an unknown token", async () => {
        const response = await share({ url: "https://example.com/recept" }, "nope");

        expect(response.status).toBe(401);
    });

    it("answers 400 when the shared content has no link", async () => {
        const { token } = await pairedDeviceToken();
        const response = await share({ url: "jen text" }, token);

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ message: "Ve sdíleném obsahu není odkaz." });
    });

    it("answers 400 for a body that is not JSON", async () => {
        const { token } = await pairedDeviceToken();

        expect((await share("not json", token)).status).toBe(400);
        expect((await share({ url: 5 }, token)).status).toBe(400);
    });

    it("answers 400 for a private host", async () => {
        const { token } = await pairedDeviceToken();
        const response = await share({ url: "http://192.168.1.10/recept" }, token);

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ message: "Adresy z lokální sítě nejsou povolené." });
    });

    it("answers 400 for a link longer than 2048 characters", async () => {
        const { token } = await pairedDeviceToken();
        const longUrl = `https://example.com/${"a".repeat(2049 - "https://example.com/".length)}`;

        const response = await share({ url: longUrl }, token);

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ message: "Odkaz je příliš dlouhý." });
        expect(await db.select().from(shareImports)).toHaveLength(0);
    });

    it("accepts a link of exactly 2048 characters", async () => {
        const { token } = await pairedDeviceToken();
        const url = `https://example.com/${"a".repeat(2048 - "https://example.com/".length)}`;

        expect((await share({ url }, token)).status).toBe(202);
    });

    it("answers 202 for a duplicate without waiting for the push", async () => {
        const { token } = await pairedDeviceToken();
        await db.insert(recipes).values({ name: "Svíčková", portions: 4, sourceUrl: "https://example.com/recept" });
        vi.mocked(notifyShareResult).mockImplementationOnce(() => new Promise(() => {}));

        const response = await share({ url: "https://example.com/recept" }, token);

        expect(response.status).toBe(202);
    });

    it("queues a link and answers 202", async () => {
        const { token } = await pairedDeviceToken();
        const response = await share({ url: "https://example.com/recept" }, token);

        expect(response.status).toBe(202);
        expect(await response.json()).toEqual({ message: "Posláno do Umai" });
        expect(await db.select().from(shareImports)).toHaveLength(1);
    });

    it("finds the link inside shared text", async () => {
        const { token } = await pairedDeviceToken();
        const response = await share({ url: "Koukni na to: https://example.com/recept." }, token);

        expect(response.status).toBe(202);
        const [job] = await db.select().from(shareImports);
        expect(job.sourceUrl).toContain("example.com/recept");
    });

    it("answers 202 for a link that is already queued, without a second job", async () => {
        const { token } = await pairedDeviceToken();
        await share({ url: "https://example.com/recept" }, token);
        const response = await share({ url: "https://example.com/recept" }, token);

        expect(response.status).toBe(202);
        expect(await response.json()).toEqual({ message: "Posláno do Umai" });
        expect(await db.select().from(shareImports)).toHaveLength(1);
        expect(notifyShareResult).not.toHaveBeenCalled();
    });

    it("tells about a duplicate and sends a push to the recipe", async () => {
        const { deviceId, token } = await pairedDeviceToken();
        const [recipe] = await db
            .insert(recipes)
            .values({ name: "Svíčková", portions: 4, sourceUrl: "https://example.com/recept" })
            .returning();

        const response = await share({ url: "https://example.com/recept" }, token);

        expect(response.status).toBe(202);
        expect(await response.json()).toEqual({ message: "Už uloženo: Svíčková" });
        expect(notifyShareResult).toHaveBeenCalledWith(deviceId, {
            title: "Už uloženo: Svíčková",
            body: "",
            url: `/recipes/${recipe.id}`,
            tag: `share-duplicate-${recipe.id}`,
        });
    });
});
