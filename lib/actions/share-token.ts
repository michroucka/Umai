"use server";

import { revalidatePath } from "next/cache";
import { requireDevice } from "@/lib/auth/session";
import { createShareToken, revokeShareToken } from "@/lib/share/share-tokens";

export async function createDeviceShareToken(): Promise<{ token: string }> {
    const device = await requireDevice();
    const token = await createShareToken(device.id);
    revalidatePath("/settings/share");
    return { token };
}

export async function revokeDeviceShareToken(): Promise<void> {
    const device = await requireDevice();
    await revokeShareToken(device.id);
    revalidatePath("/settings/share");
}
