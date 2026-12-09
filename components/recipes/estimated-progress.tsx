"use client";

import { useEffect, useState } from "react";

const PROGRESS_CEILING = 0.95;
const TIME_CONSTANT_MS = 10_000;
const TICK_MS = 250;

// The AI request reports no progress, so the bar follows a typical duration and slows down
// as it approaches the ceiling instead of stopping at a fixed point.
export function estimatedProgress(elapsedMs: number) {
    return PROGRESS_CEILING * (1 - Math.exp(-Math.max(0, elapsedMs) / TIME_CONSTANT_MS));
}

export function EstimatedProgress({ label }: { label: string }) {
    const [elapsedMs, setElapsedMs] = useState(0);

    useEffect(() => {
        const startedAt = Date.now();
        const interval = window.setInterval(() => setElapsedMs(Date.now() - startedAt), TICK_MS);
        return () => window.clearInterval(interval);
    }, []);

    const percent = Math.round(estimatedProgress(elapsedMs) * 100);

    return (
        <div className="mt-10 flex flex-col gap-3">
            <p className="text-center text-rice-dim">{label}</p>
            <div
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="h-1.5 overflow-hidden rounded-full bg-slate"
            >
                <div
                    className="h-full rounded-full bg-nori-light transition-[width] duration-300 ease-linear motion-reduce:transition-none"
                    style={{ width: `${percent}%` }}
                />
            </div>
        </div>
    );
}
