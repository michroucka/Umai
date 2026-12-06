"use server";

import { z } from "zod";
import { requireDevice } from "@/lib/auth/session";
import { saveSubscription, type PushSubscriptionKeys } from "@/lib/push/push-store";

const subscriptionSchema = z.object({
    endpoint: z.url({ protocol: /^https$/ }).max(2000),
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(200),
});

export async function savePushSubscription(input: PushSubscriptionKeys): Promise<{ error?: string }> {
    const device = await requireDevice();

    const parsed = subscriptionSchema.safeParse(input);
    if (!parsed.success) return { error: "Neplatné přihlášení k notifikacím." };

    await saveSubscription(device.id, parsed.data);
    return {};
}
