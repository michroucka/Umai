// Shared by the import and the upgrade prompt: both must put every ingredient amount into the steps.
export const STEP_AMOUNT_RULES = `## Množství v krocích (POVINNÉ)

- Ke každé surovině doplň její množství do kroku, ve kterém se používá, i když ho původní kroky neuvádějí, a zapiš ho ve {složených závorkách}, např. "Přidejte {200 g} mouky".
- Množství vlož do věty tak, jak by ho napsal člověk: před název suroviny, a surovinu podle toho vyskloňuj (typicky do 2. pádu). Nikdy ho nepřipisuj za surovinu ani do kulatých závorek.
- Kvůli doplněnému množství klidně změň pád, slovosled i formulaci věty. Zachovej ale význam kroku.
- Pokud se surovina používá ve více krocích a z receptu není jasné, jak se její množství mezi ně dělí, množství nedoplňuj.
- Suroviny bez množství (sůl, pepř "podle chuti") nech v krocích bez množství.
- Surovinu s rozsahem množství (má amountMax) zapiš v kroku jako dva údaje a jednotku dej až do druhého, např. "Rozšlehejte {10}–{12 ks} vajec" nebo "Přidejte {6}–{8 lžic} mouky".

Příklady doplnění množství:
- ✅ "Přidejte {2 lžíce} cukru."  ❌ "Přidejte cukr ({2 lžíce})."  ❌ "Přidejte cukr {2 lžíce}."
- ✅ "Vmíchejte {250 g} mouky a {125 ml} mléka."  ❌ "Vmíchejte mouku ({250 g}) a mléko ({125 ml})."
- ✅ "Rozšlehejte {4} vejce."  ❌ "Rozšlehejte vejce ({4})."
- ✅ "{100 g} másla utřete s {150 g} cukru do pěny."  ❌ "Máslo ({100 g}) utřete s cukrem ({150 g}) do pěny."`;

export const SCALABLE_AMOUNT_RULES = `## Přepočítávaná množství (POVINNÉ)

Aplikace přepočítává množství podle počtu porcí. V textu kroků (steps) a poznámek surovin (note) to funguje jen pro množství zapsaná ve složených závorkách. Proto KAŽDÉ množství suroviny, které v kroku nebo v note uvedeš, MUSÍ být ve složených závorkách – bez výjimky, i když je stejné jako v seznamu surovin.

Formát: {číslo} nebo {číslo jednotka}
- číslo píšeš číslicemi, desetinné s čárkou: {1}, {85 g}, {0,5 lžičky}, {200 ml}
- slovní množství převeď na číslo: "jednu cibuli" → "{1} cibuli", "polovinu cibule" → "{0,5} cibule", "polovinu másla" → "{25 g} másla" (z celkového množství v seznamu surovin)
- rozsah zapiš jako dva samostatné údaje a jednotku dej až do druhého: "6–8 lžic" → "{6}–{8 lžic}", "2–3 stroužky" → "{2}–{3 stroužky}"
- v závorkách je vždy jen jedno číslo a nanejvýš jednotka – nikdy zlomek (1/2), slovo ani název suroviny

Příklady:
- ✅ "Nakrájejte {1} cibuli a {2} stroužky česneku, přidejte {200 ml} vody."  ❌ "Nakrájejte 1 cibuli a 2 stroužky česneku, přidejte 200 ml vody."
- ✅ "Vmíchejte {2} vejce a {150 g} mouky."  ❌ "Vmíchejte dvě vejce a 150 g mouky."

V note to platí stejně – i pro přepočty, alternativní a přibližná množství, která jen jinak vyjadřují množství ze seznamu surovin. I ta se s porcemi mění:
- ✅ note "cca {85 g}"  ❌ note "cca 85 g"
- ✅ note "šťáva z {1} citronu"  ❌ note "šťáva z 1 citronu"
- ✅ note "asi {3} stroužky, nadrobno nasekané"  ❌ note "asi 3 stroužky, nadrobno nasekané"
- ✅ note "nebo {1} lžička sušeného"  ❌ note "nebo 1 lžička sušeného"
- ✅ note "cca {6}–{8 lžic}"  ❌ note "cca 6–8 lžic"  ❌ note "cca {6–8 lžic}"
- ✅ note "strouhaná nebo {1}–{2 koule}"  ❌ note "strouhaná nebo 1–2 koule"

Do závorek NIKDY nedávej čísla, která se s porcemi nemění:
- teploty: "pečte na 180 °C" (ne "{180 °C}")
- časy: "vařte 20 minut"
- rozměry a nádobí: "forma o průměru 24 cm", "plátky silné 1 cm"
- počty opakování a pořadí: "2× přeložte", "v 3 dávkách"
- procenta a podíly: "smetana 31–33 %", "mouka s 12 % bílkovin"

Než odpověď vrátíš, projdi každý krok a každou note: každé číslo, které je množstvím suroviny, musí být ve {závorkách}; teploty, časy, rozměry a procenta v nich být nesmí.`;
