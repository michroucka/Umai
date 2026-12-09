"use server";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod";
import { UNITS } from "@/lib/units";
import { capitalize, fetchRecipeSource, parseUrl } from "@/lib/import/recipe-source";
import { requireDevice } from "@/lib/auth/session";
import { SCALABLE_AMOUNT_RULES, STEP_AMOUNT_RULES } from "@/lib/import/scalable-amount-rules";
import { describeAnthropicError } from "@/lib/ai/anthropic-errors";
import { buildImportMessage, buildPhotoImportContent, validateImportPhotos } from "@/lib/import/import-prompt";
import { withExistingSpelling } from "@/lib/recipes/tag-names";
import { listTagNames } from "@/lib/recipes/tags";

const importedRecipeSchema = z.object({
    name: z.string(),
    description: z.string().nullable(),
    portions: z.number(),
    prepTimeMinutes: z.number().nullable(),
    imageUrl: z.string().nullable(),
    ingredients: z.array(
        z.object({
            name: z.string(),
            amount: z.number().nullable(),
            amountMax: z
                .number()
                .nullable()
                .describe(
                    'Horní mez rozsahu množství, např. 12 u "10–12 ks" (amount je pak 10); u jednoho množství null',
                ),
            unit: z.string(),
            note: z
                .string()
                .nullable()
                .describe('Upřesnění suroviny; každé množství ve {složených závorkách}, např. "cca {85 g}"'),
        }),
    ),
    steps: z.array(
        z
            .string()
            .describe('Text kroku; každé množství suroviny ve {složených závorkách}, např. "Nakrájejte {1} cibuli"'),
    ),
    tags: z
        .array(z.string())
        .describe("1–4 krátké štítky; přednostně přesné znění z existujících štítků, nový jen když žádný nesedí"),
});

export type ImportedRecipe = z.infer<typeof importedRecipeSchema>;

export type ImportResult = { ok: true; recipe: ImportedRecipe } | { ok: false; error: string };

const SYSTEM_PROMPT = `Jsi asistent, který převádí recepty do strukturované podoby pro českou receptovou aplikaci.

Dostaneš recept – buď jako strukturovaná data (schema.org JSON-LD), nebo jako text webové stránky, text vložený uživatelem, nebo jako fotky stránek kuchařky či ručně psaného receptu. Vrať recept v požadovaném formátu:

- Vše přelož do přirozené češtiny (název, popis, ingredience, kroky). Pokud je recept už česky, jen ho učeš.
- Jednotky převeď na metrické. Preferuj tyto jednotky: ${UNITS.join(", ")} - ale s rozumem - vždy použij co nejlogičtější jednotku - např. u česneku stroužky atd. Cups, oz, lb apod. převeď na g nebo ml (u sypkých surovin raději na gramy). Kusové suroviny (vejce, cibule) mají jednotku "ks". Teploty převeď na °C.
- U surovin bez množství (sůl, pepř "podle chuti") dej amount null a unit "dle chuti" nebo "dle potřeby".
- Rozsah množství v seznamu surovin (např. "10–12 ks", "6–8 lžic") dej do amount (dolní mez) a amountMax (horní mez), nikdy do note. U jednoho množství je amountMax null.
- Název suroviny piš krátce, v 1. pádě a s velkým počátečním písmenem (např. "Cibule", "Černý pepř"); upřesnění jako "nadrobno nakrájená" dej do note (malým písmenem). Pokud note obsahuje jakékoli množství (i přibližný přepočet jako "cca 85 g"), platí pro něj pravidlo o složených závorkách níže.
- Kroky postupu seskup do ucelených fází přípravy (typicky 3–8 kroků, např. "příprava těsta", "příprava náplně", "pečení"). Jeden krok = několik souvisejících vět, ne jedna věta. Vynech triviální kroky jako "připravte si všechny suroviny" nebo "předehřejte troubu" samostatně – předehřátí zmiň v kroku, kam logicky patří. Kroky piš bez číslování a nadpisů na začátku.
- portions je počet porcí; pokud není uveden, odhadni ho rozumně podle množství.
- prepTimeMinutes je celkový čas přípravy v minutách, nebo null, pokud není znám.
- imageUrl je absolutní URL hlavního obrázku receptu, pokud je v podkladech, jinak null.
- description je krátký popis (1–2 věty), nebo null.
- tags: 1–4 krátké štítky (kategorie, kuchyně, typ jídla, např. Polévka, Česká, Rychlovka). Přednostně vyber ze seznamu existujících štítků v přesném znění; nový navrhni jen, když žádný existující nesedí.
- U fotek: recept může pokračovat přes víc fotek v daném pořadí; jiné recepty na stejné stránce vynech. Co nejde přečíst, vynech nebo dej null – nehádej. imageUrl je u fotek vždy null.
- Nic si nevymýšlej – pokud nějaká informace v podkladech není, použij null.

${STEP_AMOUNT_RULES}

${SCALABLE_AMOUNT_RULES}

Uživatel může k receptu připojit doplňující pokyny (např. "přepočítej na 4 porce", "bez cibule"). Ty mají přednost před pravidly výše – uprav podle nich recept a nastav odpovídající hodnoty (např. portions a množství surovin).`;

export async function importRecipe(input: string, instructions?: string): Promise<ImportResult> {
    await requireDevice();
    const trimmed = input.trim();
    if (!trimmed) return { ok: false, error: "Vlož URL nebo text receptu." };
    if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." };

    let source: string;
    const url = parseUrl(trimmed);
    if (url) {
        try {
            source = await fetchRecipeSource(url);
        } catch (e) {
            return { ok: false, error: e instanceof Error ? e.message : "Stránku se nepodařilo stáhnout." };
        }
    } else {
        source = trimmed;
    }

    const existingTags = await listTagNames();
    return requestImportedRecipe(buildImportMessage(source, instructions, existingTags), existingTags);
}

export async function importRecipeFromPhotos(photos: string[], instructions?: string): Promise<ImportResult> {
    await requireDevice();
    if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." };
    const photosError = validateImportPhotos(photos);
    if (photosError) return { ok: false, error: photosError };

    const existingTags = await listTagNames();
    const result = await requestImportedRecipe(
        buildPhotoImportContent(photos, instructions, existingTags),
        existingTags,
    );
    return result.ok ? { ok: true, recipe: { ...result.recipe, imageUrl: null } } : result;
}

async function requestImportedRecipe(
    content: string | Anthropic.Beta.BetaContentBlockParam[],
    existingTags: string[],
): Promise<ImportResult> {
    try {
        const client = new Anthropic();
        const response = await client.beta.messages.parse({
            model: "claude-sonnet-5-5",
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: {
                effort: "low",
                format: betaZodOutputFormat(importedRecipeSchema),
            },
            system: SYSTEM_PROMPT,
            messages: [
                {
                    role: "user",
                    content,
                },
            ],
        });

        if (response.stop_reason === "refusal") return { ok: false, error: "Model odmítl recept zpracovat." };
        if (response.stop_reason === "max_tokens") return { ok: false, error: "Recept je příliš dlouhý." };
        if (!response.parsed_output) return { ok: false, error: "Nepodařilo se rozpoznat recept." };

        const recipe = response.parsed_output;
        return {
            ok: true,
            recipe: {
                ...recipe,
                tags: withExistingSpelling(recipe.tags, existingTags),
                ingredients: recipe.ingredients.map((i) => ({ ...i, name: capitalize(i.name.trim()) })),
            },
        };
    } catch (e) {
        const message = describeAnthropicError(e);
        if (message) return { ok: false, error: message };
        throw e;
    }
}
