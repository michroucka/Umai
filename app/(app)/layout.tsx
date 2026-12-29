import { Navbar } from "@/components/layout/navbar";
import { ReactNode, Suspense } from "react";
import { TimersProvider } from "@/components/timers/timers-provider";
import { getVapidConfig } from "@/lib/push/vapid";
import { TimerDock } from "@/components/timers/timer-dock";
import { AppResumeHandler } from "@/components/layout/app-resume-handler";

export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <TimersProvider pushPublicKey={getVapidConfig()?.publicKey ?? null}>
            <div className="md:grid md:grid-cols-[96px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)]">
                <Suspense>
                    <Navbar />
                </Suspense>
                {children}
            </div>
            <Suspense>
                <TimerDock />
            </Suspense>
            <AppResumeHandler />
        </TimersProvider>
    );
}
