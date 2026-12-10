"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

function isInAppPath(url: unknown): url is string {
    return typeof url === "string" && /^\/(?![/\\])/.test(url);
}

// A quick look at another app changes nothing worth a refetch of the whole page.
export const REFRESH_AFTER_HIDDEN_MS = 60 * 1000;

// iOS standalone apps ignore WindowClient.navigate(), so the worker asks the page to open the recipe itself.
// An app resumed after a while also refetches, because the home list would otherwise show data from before it was
// suspended.
export function AppResumeHandler() {
    const router = useRouter();

    useEffect(() => {
        let hiddenAt: number | null = null;

        function openUrlFromWorker(event: MessageEvent) {
            if (event.data?.type === "open-url" && isInAppPath(event.data.url)) router.push(event.data.url);
        }
        function refreshWhenVisible() {
            if (document.visibilityState === "hidden") {
                hiddenAt = Date.now();
            } else if (hiddenAt !== null && Date.now() - hiddenAt >= REFRESH_AFTER_HIDDEN_MS) {
                hiddenAt = null;
                router.refresh();
            }
        }
        navigator.serviceWorker?.addEventListener("message", openUrlFromWorker);
        document.addEventListener("visibilitychange", refreshWhenVisible);
        return () => {
            navigator.serviceWorker?.removeEventListener("message", openUrlFromWorker);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
        };
    }, [router]);

    return null;
}
