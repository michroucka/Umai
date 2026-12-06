"use server";

import { requireDevice } from "@/lib/auth/session";
import { deleteSubscription } from "@/lib/push/push-store";

export async function deletePushSubscription(endpoint: string): Promise<void> {
    const device = await requireDevice();
    await deleteSubscription(device.id, endpoint);
}
