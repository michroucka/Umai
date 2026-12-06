import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { devices, pairingCodes, pushSubscriptions, timerPushes } from "@/db/schema";
import { createPairingCode, redeemPairingCode, revokeDevice } from "@/lib/auth/devices";
import {
    deleteSubscription,
    listSubscriptions,
    replaceTimerPushes,
    saveSubscription,
    takeDueTimerPushes,
    type TimerPushInput,
} from "@/lib/push/push-store";

beforeEach(async () => {
    await db.delete(timerPushes);
    await db.delete(pushSubscriptions);
    await db.delete(devices);
    await db.delete(pairingCodes);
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

function pushFor(timerId: number, sendAt: Date): TimerPushInput {
    return { timerId, sendAt, title: `Timer ${timerId}`, body: "Hotovo", url: "/recipes/1" };
}

describe("push subscriptions", () => {
    it("saves a subscription and lists it for its device only", async () => {
        const phone = await pairNewDevice("Telefon");
        const tablet = await pairNewDevice("Tablet");

        await saveSubscription(phone.id, keysFor("https://push.example/a"));

        expect(await listSubscriptions(phone.id)).toEqual([keysFor("https://push.example/a")]);
        expect(await listSubscriptions(tablet.id)).toEqual([]);
    });

    it("moves an endpoint to the device that saved it last", async () => {
        const phone = await pairNewDevice("Telefon");
        const tablet = await pairNewDevice("Tablet");

        await saveSubscription(phone.id, keysFor("https://push.example/a"));
        await saveSubscription(tablet.id, keysFor("https://push.example/a"));

        expect(await listSubscriptions(phone.id)).toEqual([]);
        expect(await listSubscriptions(tablet.id)).toHaveLength(1);
    });

    it("keeps at most 5 subscriptions per device", async () => {
        const phone = await pairNewDevice("Telefon");
        for (let index = 1; index <= 7; index++) {
            await saveSubscription(phone.id, keysFor(`https://push.example/${index}`));
        }

        const endpoints = (await listSubscriptions(phone.id)).map((subscription) => subscription.endpoint);
        expect(endpoints.sort()).toEqual([3, 4, 5, 6, 7].map((index) => `https://push.example/${index}`));
    });

    it("deleteSubscription leaves other devices' subscriptions alone", async () => {
        const phone = await pairNewDevice("Telefon");
        const tablet = await pairNewDevice("Tablet");
        await saveSubscription(phone.id, keysFor("https://push.example/a"));
        await saveSubscription(tablet.id, keysFor("https://push.example/b"));

        await deleteSubscription(phone.id, "https://push.example/b");
        expect(await listSubscriptions(tablet.id)).toHaveLength(1);

        await deleteSubscription(phone.id, "https://push.example/a");
        expect(await listSubscriptions(phone.id)).toEqual([]);
    });
});

describe("timer pushes", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    const inOneMinute = new Date(now.getTime() + 60_000);

    it("replaces the previous pushes of the device", async () => {
        const phone = await pairNewDevice("Telefon");
        const tablet = await pairNewDevice("Tablet");
        await replaceTimerPushes(tablet.id, [pushFor(7, inOneMinute)], now);

        await replaceTimerPushes(phone.id, [pushFor(1, inOneMinute), pushFor(2, inOneMinute)], now);
        await replaceTimerPushes(phone.id, [pushFor(2, inOneMinute)], now);

        const farFuture = new Date(now.getTime() + 3_600_000);
        const taken = await takeDueTimerPushes(farFuture);
        expect(taken.map((push) => [push.deviceId, push.timerId]).sort()).toEqual([
            [phone.id, 2],
            [tablet.id, 7],
        ]);
    });

    it("keeps pushes that are already due", async () => {
        const phone = await pairNewDevice("Telefon");
        await replaceTimerPushes(phone.id, [pushFor(1, new Date(now.getTime() - 1))], now);

        await replaceTimerPushes(phone.id, [], now);

        const taken = await takeDueTimerPushes(now);
        expect(taken.map((push) => push.timerId)).toEqual([1]);
    });

    it("an incoming push replaces a due row with the same timer id", async () => {
        const phone = await pairNewDevice("Telefon");
        const cutoff = new Date(now.getTime() + 5000);
        await replaceTimerPushes(phone.id, [pushFor(1, new Date(now.getTime() + 1000))], cutoff);

        const restartedAt = new Date(now.getTime() + 600_000);
        await replaceTimerPushes(phone.id, [pushFor(1, restartedAt)], cutoff);

        expect(await takeDueTimerPushes(new Date(now.getTime() + 2000))).toEqual([]);
        const taken = await takeDueTimerPushes(new Date(now.getTime() + 601_000));
        expect(taken).toEqual([{ ...pushFor(1, restartedAt), deviceId: phone.id }]);
    });

    it("takes only due pushes and deletes them", async () => {
        const phone = await pairNewDevice("Telefon");
        await replaceTimerPushes(
            phone.id,
            [pushFor(1, new Date(now.getTime() - 1)), pushFor(2, new Date(now.getTime() + 1000))],
            new Date(now.getTime() - 10_000),
        );

        const first = await takeDueTimerPushes(now);
        const second = await takeDueTimerPushes(now);

        expect(first).toEqual([{ ...pushFor(1, new Date(now.getTime() - 1)), deviceId: phone.id }]);
        expect(second).toEqual([]);
    });

    it("deletes subscriptions and pending pushes when the device is revoked", async () => {
        const phone = await pairNewDevice("Telefon");
        await saveSubscription(phone.id, keysFor("https://push.example/a"));
        await replaceTimerPushes(phone.id, [pushFor(1, inOneMinute)], now);

        await revokeDevice(phone.id);

        expect(await listSubscriptions(phone.id)).toEqual([]);
        expect(await takeDueTimerPushes(new Date(now.getTime() + 3_600_000))).toEqual([]);
    });
});
