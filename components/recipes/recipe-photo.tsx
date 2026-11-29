import { CSSProperties } from "react";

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

export function RecipePhoto({ src, id }: { src: string | null; id: number }) {
    const recipePalette = recipePalettes[id % recipePalettes.length];

    return (
        <div className="aspect-4/3 rounded-card overflow-hidden shadow-photo transition-transform duration-300 ease-spring group-active:scale-97 lg:group-hover:-translate-y-0.75 lg:will-change-transform">
            {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploads sit behind requireDevice() and URLs can point to any host, so the /_next/image optimizer cannot fetch them
                <img src={src} alt="" className="size-full object-cover" />
            ) : (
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
            )}
        </div>
    );
}
