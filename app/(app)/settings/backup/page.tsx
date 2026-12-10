import Link from "next/link";
import { IconChevronLeft } from "@tabler/icons-react";
import { BackupSettings } from "@/components/settings/backup-settings";
import { PageTransition } from "@/components/layout/page-transition";
import { requireAdmin } from "@/lib/auth/session";

export default async function BackupPage() {
    await requireAdmin();

    return (
        <PageTransition>
            <div className="mx-auto max-w-[760px] pb-8">
                <header className="flex items-center gap-3 pt-4.5 md:pt-9">
                    <Link
                        href="/settings/share"
                        aria-label="Zpět"
                        className="grid size-11 place-items-center rounded-full bg-slate text-rice transition-transform duration-200 ease-spring active:scale-90 md:hidden"
                        transitionTypes={["nav-back"]}
                    >
                        <IconChevronLeft size={22} />
                    </Link>
                    <h1 className="font-serif text-[1.953rem] leading-tight md:text-[2.441rem]">Záloha</h1>
                </header>
                <BackupSettings />
            </div>
        </PageTransition>
    );
}
