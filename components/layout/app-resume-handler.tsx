"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

function isInAppPath(url: unknown): url is string {
    return typeof url === "string" && /^\/(?![/\\])/.test(url);
}

// iOS standalone apps ignore WindowClient.navigate(), so the worker asks the page to open the recipe itself.
// A resumed app also refetches, because the home list would otherwise show data from before it was suspended.
export function AppResumeHandler() {
    const router = useRouter();

    useEffect(() => {
        function openUrlFromWorker(event: MessageEvent) {
            if (event.data?.type === "open-url" && isInAppPath(event.data.url)) router.push(event.data.url);
        }
        function refreshWhenVisible() {
            if (document.visibilityState === "visible") router.refresh();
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
