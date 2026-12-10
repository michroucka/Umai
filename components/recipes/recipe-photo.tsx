import { CSSProperties } from "react";
import { thumbnailSrc } from "@/lib/recipes/photo-src";

const recipePalettes = [
    ["#b8552a", "#d98b3a", "#f0d9a8"],
    ["#a8321f", "#c9482c", "#f6e7a8"],
    ["#6e4422", "#9a6634", "#d9b06a"],
    ["#a77c45", "#cfae78", "#3f6b44"],
    ["#c99a5e", "#e6cf9f", "#7a3f22"],
    ["#f2efe6", "#e7e1d2", "#1e2a24"],
    ["#a52c1a", "#d65a2c", "#f2e2c0"],
    ["#c8913f", "#e3b766", "#5a3a22"],
];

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
    const recipePalette = recipePalettes[id % recipePalettes.length];

    if (!src) {
        return (
            <div
                className="recipe-plate size-full"
                style={
                    {
                        "--food-a": recipePalette[0],
                        "--food-b": recipePalette[1],
                        "--food-c": recipePalette[2],
                    } as CSSProperties
                }
                aria-hidden
            />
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
