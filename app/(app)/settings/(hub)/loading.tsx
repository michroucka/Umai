import { SettingsSkeleton } from "@/components/layout/settings-skeleton";

export default function SettingsLoading() {
    return <SettingsSkeleton title="Nastavení" backHref="/" groupCount={2} />;
}
