import { requireAdmin } from "@/lib/auth/session";
import { backupFileName, buildBackup } from "@/lib/backup/export-backup";

export async function GET() {
    await requireAdmin();

    const now = new Date();
    const backup = await buildBackup(now);
    return new Response(JSON.stringify(backup, null, 2), {
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="${backupFileName(now)}"`,
            "Cache-Control": "no-store",
        },
    });
}
