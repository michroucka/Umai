import { SettingsSkeleton } from "@/components/layout/settings-skeleton";

export default function ShareSettingsLoading() {
    return <SettingsSkeleton title="Sdílení do Umai" backHref="/" groupCount={3} />;
}
