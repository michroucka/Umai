import { IconHeart, IconHeartFilled } from "@tabler/icons-react";

const chipClass =
    "inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[.9rem] transition-colors duration-200";
const selectedChipClass = `${chipClass} bg-nori text-rice`;
const unselectedChipClass = `${chipClass} bg-slate text-rice-dim active:bg-slate-hi`;

export function TagFilter({
    tags,
    selected,
    onChange,
    favoritesOnly,
    onFavoritesChange,
}: {
    tags: string[];
    selected: string[];
    onChange: (selected: string[]) => void;
    favoritesOnly: boolean;
    onFavoritesChange: (favoritesOnly: boolean) => void;
}) {
    function toggle(name: string) {
        onChange(selected.includes(name) ? selected.filter((tag) => tag !== name) : [...selected, name]);
    }

    const nothingSelected = selected.length === 0 && !favoritesOnly;
    const FavoriteIcon = favoritesOnly ? IconHeartFilled : IconHeart;

    return (
        <div
            role="group"
            aria-label="Filtr štítků"
            className="-mx-5 mt-3.5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
        >
            <button
                type="button"
                aria-pressed={nothingSelected}
                onClick={() => {
                    onChange([]);
                    onFavoritesChange(false);
                }}
                className={nothingSelected ? selectedChipClass : unselectedChipClass}
            >
                Vše
            </button>
            <button
                type="button"
                aria-pressed={favoritesOnly}
                onClick={() => onFavoritesChange(!favoritesOnly)}
                className={`${favoritesOnly ? selectedChipClass : unselectedChipClass} gap-1.5`}
            >
                <FavoriteIcon size={16} aria-hidden />
                Oblíbené
            </button>
            {tags.map((name) => {
                const isSelected = selected.includes(name);
                return (
                    <button
                        key={name}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggle(name)}
                        className={isSelected ? selectedChipClass : unselectedChipClass}
                    >
                        {name}
                    </button>
                );
            })}
        </div>
    );
}
