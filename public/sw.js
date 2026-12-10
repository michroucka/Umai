// Service worker for Umai: Web Push only. No fetch handler and no caching on
// purpose - a stale recipe would be a real bug, and a pass-through fetch
// handler only adds latency to every request (current Chrome no longer needs
// one for "Add to Home Screen", iOS never did).
self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
    // A push without a (valid JSON) payload, e.g. a test push from DevTools,
    // still has to show something - iOS can revoke push permission for
    // pushes that end without a notification.
    let data = {};
    try {
        data = event.data?.json() ?? {};
    } catch {}
    event.waitUntil(showTimerNotification(data));
});

// The notification shows even when the app is open: on iOS the foreground
// check (a visible, focused window client) did not detect the open app.
// renotify without a tag makes showNotification reject, so a payload-less
// push must not set it.
async function showTimerNotification(data) {
    await self.registration.showNotification(data.title ?? "Umai", {
        body: data.body ?? "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        ...(data.tag ? { tag: data.tag, renotify: true } : {}),
        data: { url: data.url },
    });
}

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const targetUrl = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
    event.waitUntil(showInAppWindow(targetUrl));
});

// The click reuses an already open app window instead of opening a duplicate.
// iOS standalone apps ignore WindowClient.navigate(), so the page is asked to
// navigate itself with a message (handled by AppResumeHandler). With no window
// (or one that cannot be focused) a new one opens.
async function showInAppWindow(targetUrl) {
    const windows = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
    });
    const appWindow = windows.find((window) => "focus" in window);
    if (appWindow) {
        const { pathname, search, hash } = new URL(targetUrl);
        try {
            // Focus first: a suspended page may drop a message sent before it wakes up.
            const focusedWindow = await appWindow.focus();
            (focusedWindow ?? appWindow).postMessage({ type: "open-url", url: pathname + search + hash });
            return;
        } catch {}
    }
    if (clients.openWindow) await clients.openWindow(targetUrl);
}
