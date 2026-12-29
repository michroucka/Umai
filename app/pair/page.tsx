import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ChopstickPair } from "@/components/brand/chopsticks";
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
        <main className="relative flex min-h-[calc(100dvh-var(--status-bar-strip))] flex-col overflow-hidden px-6 pt-7 pb-10 md:px-[max(2.5rem,14vw)] md:pt-12">
            <ChopstickPair className="absolute -top-17.5 right-[-7vw] h-[min(18.75rem,72vw)] w-auto text-yuzu md:right-[12vw] md:h-[70dvh]" />
            <Image
                src="/brand/umai-horizontal.svg"
                alt="Umai"
                width={139}
                height={48}
                className="relative h-10 w-auto self-start"
                priority
            />
            <div className="relative my-auto max-w-[440px] pt-36">
                <h1 className="font-display text-[clamp(2rem,11.3vw,2.75rem)] leading-[1.24]">
                    Spárovat
                    <br />
                    zařízení
                </h1>
                <p className="mt-3 mb-6 text-[1.05rem] leading-[1.4]">
                    Recepty vidí jen spárovaná zařízení. Kód ti dá správce v&nbsp;Nastavení, platí 15&nbsp;minut
                    a&nbsp;jen jednou.
                </p>
                <PairForm next={nextPath} suggestedName={suggestedName} />
            </div>
        </main>
    );
}
