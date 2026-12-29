import type { ReactNode } from "react";

export function ImportTips({ source }: { source: "link" | "text" | "photo" }) {
    return (
        <>
            {source === "photo" ? (
                <>
                    <TipCard title="Jak fotit">
                        Vyfoť celou stránku ostře, při dobrém světle a bez stínu od telefonu. Jeden import je jeden
                        recept – když má víc stránek, přidej je v pořadí.
                    </TipCard>
                    <TipCard title="Ručně psané recepty">
                        AI přečte i rukopis. Co nepřečte, vynechá – množství si proto ve formuláři zkontroluj.
                    </TipCard>
                </>
            ) : source === "link" ? (
                <>
                    <TipCard title="Které odkazy fungují">
                        Nejlíp receptové weby, které mají recept ve strukturovaných datech – to má většina velkých
                        kuchařských webů. Poradí si ale i s jinou stránkou, kde je recept napsaný jako text.
                    </TipCard>
                    <TipCard title="Co se stane po importu">
                        AI recept přeloží do češtiny, převede jednotky na gramy a mililitry a vyplní formulář. Před
                        uložením si všechno ještě zkontroluješ. Když odkaz nejde načíst, vlož text receptu.
                    </TipCard>
                </>
            ) : (
                <>
                    <TipCard title="Jakýkoli text">
                        Recept z e-mailu, z poznámek v mobilu nebo opsaný od babičky. Nadpisy jako „Suroviny“ a „Postup“
                        nejsou potřeba – suroviny a kroky AI pozná sama.
                    </TipCard>
                    <TipCard title="Jednotky a čísla">
                        Hrnky, unce a libry převede na gramy nebo mililitry, stupně Fahrenheita na °C a slovní množství
                        jako „dvě vejce“ na čísla.
                    </TipCard>
                </>
            )}
            <TipCard title="Doplňující pokyny">
                Napiš, co má AI upravit, třeba <Code>přepočítej na 4 porce</Code> nebo <Code>bez cibule</Code>.
            </TipCard>
        </>
    );
}

export function FormTips() {
    return (
        <>
            <TipCard title="Množství, která se přepočítají">
                Množství v krocích a v poznámkách k surovinám napiš do složených závorek, třeba <Code>{"{500 g}"}</Code>{" "}
                nebo <Code>{"{0,5 lžičky}"}</Code>. Při změně porcí se přepočítají. Teploty a časy nech bez závorek.
            </TipCard>
            <TipCard title="Jednotky">
                Vyber jednotku ze seznamu, nebo napiš vlastní. Množství může být i desetinné, s čárkou: 0,5.
            </TipCard>
            <TipCard title="Pořadí">
                Šipkami posuneš ingredienci nahoru nebo dolů. Novou přidáš tak, že začneš psát do posledního prázdného
                řádku.
            </TipCard>
        </>
    );
}

export function UpgradeTips() {
    return (
        <>
            <TipCard title="Co AI dělá">
                Doplní do kroků množství surovin ve složených závorkách, třeba <Code>{"{150 g} cukru"}</Code>, aby se
                přepočítala při změně porcí. Názvy, množství surovin ani počet kroků nemění.
            </TipCard>
            <TipCard title="Doladění">
                Když se něco nelíbí, napiš to do poznámky pro AI a dej Doladit. Uloží se až po stisknutí Uložit.
            </TipCard>
        </>
    );
}

function TipCard({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="rounded-card bg-[linear-gradient(140deg,#2b3530,var(--color-slate))] p-4.5">
            <h3 className="mb-1.5 font-bold tracking-tight text-lg">{title}</h3>
            <p className="text-[.92rem] leading-normal text-rice-dim">{children}</p>
        </section>
    );
}

function Code({ children }: { children: ReactNode }) {
    return (
        <code className="whitespace-nowrap rounded-md bg-ink-deep px-1.5 py-0.5 font-mono text-[.85rem] text-rice">
            {children}
        </code>
    );
}
