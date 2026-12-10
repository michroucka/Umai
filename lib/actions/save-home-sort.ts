"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { devices } from "@/db/schema";
import { requireDevice } from "@/lib/auth/session";
import { isRecipeSort } from "@/lib/recipes/sort-recipes";

export async function saveHomeSort(sort: string): Promise<void> {
    const device = await requireDevice();
    if (!isRecipeSort(sort)) {
        throw new Error(`Unknown home sort: ${sort}`);
    }
    await db.update(devices).set({ homeSort: sort }).where(eq(devices.id, device.id));
    revalidatePath("/");
}
