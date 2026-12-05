import { UmaiKanji } from "@/components/recipes/umai-kanji";

export function CookDone() {
    return (
        <div className="pt-6 text-center">
            <UmaiKanji className="mx-auto mb-2.5 h-18 w-auto animate-pop text-yuzu" />
            <h2 className="font-serif text-[2.441rem] leading-tight">Dobrou chuť!</h2>
        </div>
    );
}
