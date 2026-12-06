import { useSyncExternalStore } from "react";

const HOME_LIST_SEARCH_KEY = "umai:home-list-search";

// sessionStorage can throw (e.g. storage disabled); the back link then falls back to the unfiltered list.
export function rememberHomeListSearch(search: string) {
    try {
        sessionStorage.setItem(HOME_LIST_SEARCH_KEY, search);
    } catch {}
}

function readHomeListHref() {
    try {
        return "/" + (sessionStorage.getItem(HOME_LIST_SEARCH_KEY) ?? "");
    } catch {
        return "/";
    }
}

function subscribeToNothing() {
    return () => {};
}

// The home list writes its filter to the URL with replaceState; on iOS home-screen apps there is no
// browser back button, so the in-app back link has to rebuild that URL itself.
export function useHomeListHref() {
    return useSyncExternalStore(subscribeToNothing, readHomeListHref, () => "/");
}
