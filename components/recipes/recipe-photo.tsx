import { CSSProperties } from "react";
import { UmaiBowl } from "@/components/recipes/umai-bowl";
import { thumbnailSrc } from "@/lib/recipes/photo-src";

const PLACEHOLDER_TINTS = ["#b8552a", "#a8321f", "#6e4422", "#3f6b44", "#a77c45", "#5f7f86", "#d65a2c", "#8a6a1f"];

/**
 * "thumb" is the card-sized copy, loaded only near the viewport. "full" shows that copy as its background
 * until the large photo arrives: a tapped card has it cached, so the photo that morphs into the detail never
 * blinks while the large one loads.
 */
export function RecipePhoto({
    src,
    id,
    size,
    priority = false,
}: {
    src: string | null;
    id: number;
    size: "thumb" | "full";
    priority?: boolean;
}) {
    if (!src) {
        const tint = PLACEHOLDER_TINTS[id % PLACEHOLDER_TINTS.length];
        return (
            <div
                className="recipe-placeholder grid size-full place-items-center"
                style={{ "--placeholder-tint": tint } as CSSProperties}
                aria-hidden
            >
                <UmaiBowl className="h-[56%] w-auto" />
            </div>
        );
    }

    const thumbnail = thumbnailSrc(src);
    if (size === "thumb") {
        return (
            // eslint-disable-next-line @next/next/no-img-element -- uploads sit behind requireDevice() and URLs can point to any host, so the /_next/image optimizer cannot fetch them
            <img
                src={thumbnail}
                alt=""
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                className="size-full object-cover"
            />
        );
    }

    return (
        // eslint-disable-next-line @next/next/no-img-element -- see above
        <img
            src={src}
            alt=""
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="size-full object-cover bg-cover bg-center"
            style={thumbnail === src ? undefined : { backgroundImage: `url("${thumbnail}")` }}
        />
    );
}
