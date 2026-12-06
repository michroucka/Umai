import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PairForm } from "@/components/devices/pair-form";
import { suggestDeviceName } from "@/lib/auth/device-name";
import { safeNextPath } from "@/lib/auth/next-path";
import { getCurrentDevice } from "@/lib/auth/session";

type PairPageProps = {
    searchParams: Promise<{ next?: string | string[] }>;
};

export default async function PairPage({ searchParams }: PairPageProps) {
    const { next } = await searchParams;

    const firstNext = Array.isArray(next) ? next[0] : next;
    const nextPath = safeNextPath(firstNext ?? "");

    if (await getCurrentDevice()) {
        redirect(nextPath);
    }

    const suggestedName = suggestDeviceName((await headers()).get("user-agent"));

    return (
        <main className="mx-auto flex min-h-[calc(100dvh-var(--status-bar-strip))] max-w-[440px] flex-col justify-center px-5 py-10">
            <Image
                src="/brand/umai-horizontal.svg"
                alt="Umai"
                width={144}
                height={48}
                className="h-9 w-auto self-start"
                priority
            />
            <h1 className="mt-8 font-serif text-[2.441rem] leading-[1.05]">Spárovat zařízení</h1>
            <p className="mt-3 mb-7 leading-normal text-rice-dim">
                Recepty vidí jen spárovaná zařízení. Kód ti dá správce v Nastavení, platí 15 minut a jen jednou.
            </p>
            <PairForm next={nextPath} suggestedName={suggestedName} />
        </main>
    );
}
