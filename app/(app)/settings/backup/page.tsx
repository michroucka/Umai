import { BackupSettings } from "@/components/settings/backup-settings";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsHeader } from "@/components/layout/settings-header";
import { requireAdmin } from "@/lib/auth/session";

export default async function BackupPage() {
    await requireAdmin();

    return (
        <PageTransition>
            <div className="mx-auto max-w-[760px] pb-8">
                <SettingsHeader title="Záloha" backHref="/settings/share" />
                <BackupSettings />
            </div>
        </PageTransition>
    );
}
