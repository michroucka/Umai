"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { parseBackup } from "@/lib/backup/backup-format";
import { restoreBackup } from "@/lib/backup/restore-backup";

export type RestoreBackupState =
    { status: "idle" } | { status: "done"; added: number; skipped: number } | { status: "error"; message: string };

export async function restoreBackupAction(
    _previous: RestoreBackupState,
    formData: FormData,
): Promise<RestoreBackupState> {
    await requireAdmin();

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
        return { status: "error", message: "Vyber soubor se zálohou." };
    }

    const backup = parseBackup(await file.text());
    if (!backup) {
        return { status: "error", message: "Soubor není záloha Umai." };
    }

    const { added, skipped } = restoreBackup(backup);
    revalidatePath("/");
    return { status: "done", added, skipped };
}
