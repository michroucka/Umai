import { BackupSettings } from "@/components/settings/backup-settings";
import { PageTransition } from "@/components/layout/page-transition";
import { SettingsContent } from "@/components/layout/settings-group";
import { PageSheet } from "@/components/layout/page-sheet";
import { SettingsHeader } from "@/components/layout/settings-header";
import { requireAdmin } from "@/lib/auth/session";

export default async function BackupPage() {
    await requireAdmin();

    return (
        <PageTransition>
            <SettingsHeader title="Záloha" backHref="/settings" />
            <PageSheet>
                <SettingsContent>
                    <BackupSettings />
                </SettingsContent>
            </PageSheet>
        </PageTransition>
    );
}
