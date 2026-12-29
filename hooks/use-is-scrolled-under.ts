import { type RefObject, useEffect, useState } from "react";

/** True while the top edge of `target` is scrolled under the bottom edge of the sticky `bar`. */
export function useIsScrolledUnder(target: RefObject<HTMLElement | null>, bar: RefObject<HTMLElement | null>) {
    const [isUnder, setIsUnder] = useState(false);

    useEffect(() => {
        function update() {
            if (!target.current || !bar.current) return;
            setIsUnder(target.current.getBoundingClientRect().top < bar.current.getBoundingClientRect().bottom);
        }

        window.addEventListener("scroll", update, { passive: true });
        return () => window.removeEventListener("scroll", update);
    }, [target, bar]);

    return isUnder;
}
