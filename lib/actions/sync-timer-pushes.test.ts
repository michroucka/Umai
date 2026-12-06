import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { db } from "@/db";
import { devices, pairingCodes, timerPushes } from "@/db/schema";
import { syncTimerPushes, type TimerToNotify } from "@/lib/actions/sync-timer-pushes";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { takeDueTimerPushes } from "@/lib/push/push-store";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));

const NOW = new Date("2026-12-06T12:00:00.000Z");
let cookieJar: Map<string, string>;

beforeEach(async () => {
    await db.delete(timerPushes);
    await db.delete(devices);
    await db.delete(pairingCodes);

    cookieJar = new Map();
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});

afterEach(() => {
    vi.useRealTimers();
});

async function signIn(name: string) {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, name);
    if (!paired) throw new Error("pairing failed");
    cookieJar.set(DEVICE_COOKIE_NAME, paired.token);
    return paired.device;
}

function timer(id: number, overrides: Partial<TimerToNotify> = {}): TimerToNotify {
    return { id, label: "Těstoviny", recipe: { id: 7, name: "Carbonara" }, remainingMs: 60_000, ...overrides };
}

async function storedPushes() {
    return (await db.select().from(timerPushes)).sort((a, b) => a.timerId - b.timerId);
}

describe("syncTimerPushes", () => {
    it("redirects to /pair without a device", async () => {
        await expect(syncTimerPushes([timer(1)])).rejects.toThrow("NEXT_REDIRECT /pair");
    });

    it("stores one push per timer with sendAt from remainingMs", async () => {
        const device = await signIn("Telefon");

        await syncTimerPushes([timer(1, { remainingMs: 60_000 }), timer(2, { remainingMs: 300_000 })]);

        const pushes = await storedPushes();
        expect(pushes.map((push) => [push.deviceId, push.timerId, push.sendAt.getTime()])).toEqual([
            [device.id, 1, NOW.getTime() + 60_000],
            [device.id, 2, NOW.getTime() + 300_000],
        ]);
    });

    it("builds the Czech title, body and url", async () => {
        await signIn("Telefon");

        await syncTimerPushes([timer(1)]);

        const [push] = await storedPushes();
        expect(push).toMatchObject({
            title: "Minutka doběhla",
            body: "Těstoviny · Carbonara",
            url: "/recipes/7",
        });
    });

    it("replaces the previous pushes of the device", async () => {
        await signIn("Telefon");
        await syncTimerPushes([timer(1), timer(2)]);

        await syncTimerPushes([timer(3)]);

        expect((await storedPushes()).map((push) => push.timerId)).toEqual([3]);
    });

    it("keeps a push that is due within the next few seconds", async () => {
        await signIn("Telefon");
        await syncTimerPushes([timer(1, { remainingMs: 60_000 })]);
        vi.advanceTimersByTime(59_000);

        await syncTimerPushes([]);

        vi.advanceTimersByTime(2_000);
        expect((await takeDueTimerPushes(new Date())).map((push) => push.timerId)).toEqual([1]);
    });

    it("ignores input with more than 20 timers", async () => {
        await signIn("Telefon");
        await syncTimerPushes([timer(100)]);
        const tooMany = Array.from({ length: 21 }, (_, index) => timer(index + 1));

        await syncTimerPushes(tooMany);

        expect((await storedPushes()).map((push) => push.timerId)).toEqual([100]);
    });

    it("ignores input with duplicate timer ids", async () => {
        await signIn("Telefon");
        await syncTimerPushes([timer(100)]);

        await syncTimerPushes([timer(1), timer(1)]);

        expect((await storedPushes()).map((push) => push.timerId)).toEqual([100]);
    });
});
