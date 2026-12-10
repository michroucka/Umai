import { SettingsSkeleton } from "@/components/layout/settings-skeleton";

export default function BackupLoading() {
    return <SettingsSkeleton title="Záloha" backHref="/settings/share" groupCount={1} />;
}
