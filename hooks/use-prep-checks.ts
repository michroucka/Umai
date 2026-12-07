"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { readPrepChecks, writePrepChecks } from "@/lib/recipes/prep-checks";

const NO_CHECKED_IDS: ReadonlySet<number> = new Set();

function subscribeToNothing() {
    return () => {};
}

function loadCheckedIds(recipeId: number) {
    return typeof window === "undefined" ? [] : readPrepChecks(window.localStorage, recipeId, Date.now());
}

export function usePrepChecks(recipeId: number) {
    const [checkedIds, setCheckedIds] = useState<number[]>(() => loadCheckedIds(recipeId));
    // Handlers read the latest list from here so two toggles in one event do not both start from the same state.
    const latestCheckedIds = useRef(checkedIds);
    // The server renders no ticks, so the saved ones may only show after hydration.
    const hydrated = useSyncExternalStore(
        subscribeToNothing,
        () => true,
        () => false,
    );

    function update(next: (current: number[]) => number[]) {
        const updated = next(latestCheckedIds.current);
        latestCheckedIds.current = updated;
        setCheckedIds(updated);
        writePrepChecks(window.localStorage, recipeId, updated, Date.now());
    }

    function toggle(ingredientId: number) {
        update((current) =>
            current.includes(ingredientId) ? current.filter((id) => id !== ingredientId) : [...current, ingredientId],
        );
    }

    function clear() {
        update(() => []);
    }

    return { checkedIds: hydrated ? new Set(checkedIds) : NO_CHECKED_IDS, toggle, clear };
}
