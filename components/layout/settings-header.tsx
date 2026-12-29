import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";

// Wider screens reach the settings from the sidebar, so the link back to the app is phone only;
// the link from a subpage back to the settings shows everywhere.
export function SettingsHeader({ title, backHref }: { title: string; backHref: string }) {
    const isBackToApp = backHref === "/";

    return (
        <PageHeader
            title={title}
            back={<BackLink href={backHref} className={isBackToApp ? "md:hidden" : undefined} />}
        />
    );
}
