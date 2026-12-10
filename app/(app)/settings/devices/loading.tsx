import { SettingsSkeleton } from "@/components/layout/settings-skeleton";

export default function DevicesLoading() {
    return <SettingsSkeleton title="Nastavení" backHref="/" groupCount={2} />;
}
