import { SettingsSkeleton } from "@/components/layout/settings-skeleton";

export default function DevicesLoading() {
    return <SettingsSkeleton title="Zařízení" backHref="/settings" groupCount={2} />;
}
