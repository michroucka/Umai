import { Navbar } from "@/components/layout/navbar";
import { ReactNode, Suspense } from "react";
import { TimersProvider } from "@/components/timers/timers-provider";
import { getVapidConfig } from "@/lib/push/vapid";
import { TimerDock } from "@/components/timers/timer-dock";
import { AppResumeHandler } from "@/components/layout/app-resume-handler";

export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <TimersProvider pushPublicKey={getVapidConfig()?.publicKey ?? null}>
            <div className="md:grid md:grid-cols-[104px_1fr] lg:grid-cols-[248px_1fr]">
                <Navbar />
                {children}
            </div>
            <Suspense>
                <TimerDock />
            </Suspense>
            <AppResumeHandler />
        </TimersProvider>
    );
}
