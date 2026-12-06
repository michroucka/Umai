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
    if (data.tag && (await isAppInForeground())) {
        // The open app already rings its own chime. The notification is still
        // shown first because iOS revokes push permission for pushes that
        // show nothing.
        const shown = await self.registration.getNotifications({ tag: data.tag });
        shown.forEach((notification) => notification.close());
    }
}

async function isAppInForeground() {
    const windows = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
    });
    return windows.some((window) => window.visibilityState === "visible" && window.focused);
}

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const targetUrl = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
    event.waitUntil(showInAppWindow(targetUrl));
});

// The click reuses an already open app window (navigated to the recipe)
// instead of opening a duplicate. navigate() throws for a window this worker
// doesn't control (e.g. opened before the worker was installed) - then a new
// window is the fallback.
async function showInAppWindow(targetUrl) {
    const windows = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
    });
    const appWindow = windows.find((window) => "focus" in window);
    if (appWindow) {
        try {
            const focusedWindow = await appWindow.focus();
            if (focusedWindow.url === targetUrl) return;
            await focusedWindow.navigate(targetUrl);
            return;
        } catch {}
    }
    if (clients.openWindow) await clients.openWindow(targetUrl);
}
