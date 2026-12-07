"use server";

import { revalidatePath } from "next/cache";
import { requireDevice } from "@/lib/auth/session";
import { normalizeCookNote, setCookNote } from "@/lib/recipes/cooks";

export async function saveCookNote(cookId: number, note: string) {
    await requireDevice();
    const cook = setCookNote(cookId, normalizeCookNote(note));
    if (!cook) {
        throw new Error("The cook does not exist.");
    }
    revalidatePath(`/recipes/${cook.recipeId}`);
}

export async function deleteCookNote(cookId: number) {
    await requireDevice();
    const cook = setCookNote(cookId, null);
    if (cook) {
        revalidatePath(`/recipes/${cook.recipeId}`);
    }
}
