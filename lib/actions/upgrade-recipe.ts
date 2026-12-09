"use server";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import * as z from "zod";
import { requireDevice } from "@/lib/auth/session";
import { describeAnthropicError } from "@/lib/ai/anthropic-errors";
import { SCALABLE_AMOUNT_RULES } from "@/lib/import/scalable-amount-rules";
import { AI_NOTE_MAX_LENGTH } from "@/lib/recipes/ai-note";
import {
    applyUpgradeProposal,
    buildUpgradeMessage,
    loadUpgradeRecipe,
    upgradeProposalSchema,
    validateUpgradeProposal,
    type UpgradeProposal,
} from "@/lib/recipes/recipe-upgrade";

export type ProposeResult = { ok: true; proposal: UpgradeProposal } | { ok: false; error: string };

const SYSTEM_PROMPT = `Jsi asistent, který vylepšuje uložený recept v české receptové aplikaci.

Dostaneš recept jako JSON: seznam surovin (id, název, množství, jednotka, poznámka) a kroky postupu (id, text). Tvým úkolem je doplnit do kroků množství surovin:

- Ke každé surovině doplň její množství do kroku, ve kterém se používá, a zapiš ho ve {složených závorkách}, např. "Přidejte {200 g} mouky".
- Množství vlož do věty tak, jak by ho napsal člověk: před název suroviny, a surovinu podle toho vyskloňuj (typicky do 2. pádu). Nikdy ho nepřipisuj za surovinu ani do kulatých závorek.
- Kvůli doplněnému množství klidně změň pád, slovosled i formulaci věty. Zachovej ale význam kroku, nepřidávej ani neubírej žádné informace a kroky.
- Pokud se surovina používá ve více krocích a z receptu není jasné, jak se její množství mezi ně dělí, množství nedoplňuj.
- Surovině bez poznámky můžeš přidat krátkou poznámku, pokud pomůže (např. jak se její množství dělí mezi kroky). Existující poznámku nikdy neodstraňuj ani nevyprazdňuj.
- Množství, která už v krocích nebo poznámkách jsou uvedena, dej také do {složených závorek}.
- Na nic jiného nesahej: neměň názvy, množství ani jednotky surovin, ani počet a pořadí kroků.
- Vrať všechny kroky a poznámky všech surovin s jejich id ve stejném pořadí, v jakém jsi je dostal, i ty, které se nezměnily.

Příklady doplnění množství:
- ✅ "Přidejte {2 lžíce} cukru."  ❌ "Přidejte cukr ({2 lžíce})."  ❌ "Přidejte cukr {2 lžíce}."
- ✅ "Vmíchejte {250 g} mouky a {125 ml} mléka."  ❌ "Vmíchejte mouku ({250 g}) a mléko ({125 ml})."
- ✅ "Rozšlehejte {4} vejce."  ❌ "Rozšlehejte vejce ({4})."
- ✅ "{100 g} másla utřete s {150 g} cukru do pěny."  ❌ "Máslo ({100 g}) utřete s cukrem ({150 g}) do pěny."

${SCALABLE_AMOUNT_RULES}

Uživatel může připojit poznámku k aktuálnímu návrhu (např. "máslo v kroku 4 je jen na vymazání formy"). Uprav podle ní návrh: má přednost před pravidly o tom, kam a jak množství doplnit a jak kroky formulovat. Ani podle poznámky ale neodstraňuj ani nevyprazdňuj existující poznámky surovin a neměň názvy, množství ani jednotky surovin, ani počet a pořadí kroků.`;

const recipeIdSchema = z.number().int().positive();
const INVALID_PROPOSAL_ERROR = "AI vrátila neplatný návrh, zkus to znovu.";
const STALE_ERROR = "Recept se mezitím změnil, načti vylepšení znovu.";

const refineSchema = z.object({
    proposal: upgradeProposalSchema,
    note: z.string().trim().min(1).max(AI_NOTE_MAX_LENGTH),
});

export async function proposeRecipeUpgrade(
    recipeId: number,
    refine?: { proposal: UpgradeProposal; note: string },
): Promise<ProposeResult> {
    await requireDevice();
    if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." };

    const parsedRefine = refine === undefined ? undefined : refineSchema.safeParse(refine);
    if (parsedRefine && !parsedRefine.success) {
        return { ok: false, error: "Poznámku pro AI se nepodařilo zpracovat." };
    }

    if (!recipeIdSchema.safeParse(recipeId).success) return { ok: false, error: "Recept neexistuje." };
    const recipe = loadUpgradeRecipe(recipeId);
    if (!recipe) return { ok: false, error: "Recept neexistuje." };
    if (parsedRefine && !validateUpgradeProposal(recipe, parsedRefine.data.proposal)) {
        return { ok: false, error: STALE_ERROR };
    }

    try {
        const client = new Anthropic();
        const response = await client.beta.messages.parse({
            model: "claude-sonnet-5-5",
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: {
                effort: "low",
                format: betaZodOutputFormat(upgradeProposalSchema),
            },
            system: SYSTEM_PROMPT,
            messages: [{ role: "user", content: buildUpgradeMessage(recipe, parsedRefine?.data) }],
        });

        if (response.stop_reason === "refusal") return { ok: false, error: "Model odmítl recept zpracovat." };
        if (response.stop_reason === "max_tokens") return { ok: false, error: "Recept je příliš dlouhý." };
        if (!response.parsed_output) return { ok: false, error: INVALID_PROPOSAL_ERROR };

        const proposal = response.parsed_output;
        if (!validateUpgradeProposal(recipe, proposal)) {
            return { ok: false, error: INVALID_PROPOSAL_ERROR };
        }
        return { ok: true, proposal };
    } catch (e) {
        const message = describeAnthropicError(e);
        if (message) return { ok: false, error: message };
        throw e;
    }
}

export async function applyRecipeUpgrade(recipeId: number, proposal: UpgradeProposal): Promise<{ error: string }> {
    await requireDevice();
    const staleError = { error: STALE_ERROR };

    if (!recipeIdSchema.safeParse(recipeId).success) return staleError;

    const parsed = upgradeProposalSchema.safeParse(proposal);
    if (!parsed.success) return staleError;
    if (applyUpgradeProposal(recipeId, parsed.data) === "stale") return staleError;

    revalidatePath(`/recipes/${recipeId}`);
    redirect(`/recipes/${recipeId}`, RedirectType.replace);
}
