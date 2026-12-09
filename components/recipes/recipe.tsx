"use client";

import { RecipeWithDetails, ShoppingEntry } from "@/lib/types";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { CookMode } from "@/components/recipes/cook-mode";
import { RecipeDetail } from "@/components/recipes/recipe-detail";
import { usePrepChecks } from "@/hooks/use-prep-checks";
import { MAX_PORTIONS, MIN_PORTIONS } from "@/lib/recipes/portions";

function clampPortions(value: number): number {
    return Math.min(MAX_PORTIONS, Math.max(MIN_PORTIONS, value));
}

export function Recipe({ recipe, shoppingEntry }: { recipe: RecipeWithDetails; shoppingEntry: ShoppingEntry | null }) {
    const [cooking, setCooking] = useState<boolean>(false);
    const [portions, setPortions] = useState<number>(shoppingEntry?.portions ?? recipe.portions);
    const portionsFactor = portions / recipe.portions;
    const { checkedIds, toggle: toggleCheck, clear: clearChecks } = usePrepChecks(recipe.id);

    function changePortions(value: number) {
        setPortions(clampPortions(value));
    }

    const wakeLockRef = useRef<WakeLockSentinel | null>(null);

    // TODO: wake lock fixes
    // - Race on unmount: request() is async, so if cleanup runs before it
    //   resolves (fast unmount, StrictMode double-mount in dev), the lock is
    //   acquired after cleanup and never released. Track a `cancelled` flag
    //   in the effect and release the fresh sentinel right after `await`
    //   when it's set.
    // - Leaked sentinel: acquireWakeLock() overwrites the ref without
    //   releasing the previous sentinel. Skip the request when a live
    //   (`!released`) sentinel is already held.
    // - Unsupported API: `navigator.wakeLock?.request` silently does nothing
    //   when the API is missing (e.g. iOS home screen apps before 18.4).
    //   Check `"wakeLock" in navigator` explicitly if the user should know.
    useEffect(() => {
        async function acquireWakeLock() {
            try {
                wakeLockRef.current = await navigator.wakeLock?.request("screen");
            } catch (err) {
                console.error("Failed to acquireWakeLock: ", err);
            }
        }

        function handleVisibilityChange() {
            if (document.visibilityState === "visible") {
                acquireWakeLock();
            }
        }

        acquireWakeLock();
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            wakeLockRef.current?.release();
        };
    }, []);

    // The detail stays mounted under cook mode, so closing it returns to the same scroll position.
    return (
        <>
            <RecipeDetail
                recipe={recipe}
                portions={portions}
                portionsFactor={portionsFactor}
                onPortionsChange={changePortions}
                prepChecks={{ checkedIds, onToggle: toggleCheck, onClear: clearChecks }}
                onCook={() => setCooking(true)}
                shoppingEntry={shoppingEntry}
            />
            <AnimatePresence>
                {cooking && (
                    <CookMode
                        key="cook"
                        recipe={recipe}
                        portions={portions}
                        portionsFactor={portionsFactor}
                        onClose={() => setCooking(false)}
                        onCookFinished={clearChecks}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
