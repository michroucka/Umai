# AI recipe upgrade – design

Roadmap item "AI recipe upgrade", narrowed to what the owner needs now: scalable amounts in the steps of older recipes.

## Why

Steps follow the portions only for amounts written as `{500 g}`. Recipes written before that feature have no amounts in their steps at all: the owner left them out on purpose, because a plain number in a step would be wrong after changing the portions. Cooking from such a recipe means jumping back to the ingredient list ("how much flour goes in here?"). The upgrade lets AI put the amounts from the ingredient list into the steps as scalable text, with a review before anything is saved.

## Goals

- From the recipe detail, ask AI to add amounts from the ingredient list into the step text as `{…}` scalable amounts, and to wrap amounts that are already in the steps or ingredient notes.
- AI may write a new note to an ingredient that has none, e.g. how its amount splits ("{100 g} do těsta, zbytek na posyp"). It never removes an existing note (decided by the owner).
- AI may adjust the wording to fit an amount in: grammatical case ("mouku" -> "{250 g} mouky"), word order, light rewording. The meaning of each step stays.
- Review the proposal before saving: changes shown inline in each step (removed words struck through, added words highlighted).
- Refine the proposal by writing a note to AI ("máslo v kroku 4 je jen na vymazání formy") and asking again, as many times as wanted.
- Save directly from the review screen.

## Non-goals

- Changing anything else: ingredient names, amounts and units, name, portions, prep time, tags, photo, number or order of steps.
- Editing the proposal by hand on the review screen (a later normal edit does that).
- Upgrading several recipes at once, undo or history of upgrades.
- Keeping the proposal when leaving the page.
- Amount ranges in the ingredient list (separate roadmap item).

## Anti-goals

- A wrong amount in a step is worse than none. When an ingredient is split between steps and the recipe does not say how (sugar for the dough and for the topping), AI leaves that amount out instead of guessing.
- Saving must not break what hangs on ingredient and step ids: shopping list tick carry-over (`ingredient_id`), prep ticks in the detail, step timers (`step:{stepId}:…`). So no delete-and-reinsert like `updateRecipe`.
- Temperatures, times, sizes and counts of repetitions never go into `{}` (same rules as import).

## Approaches

1. **Stateless refine + in-place save (picked).** Each request sends AI the saved recipe, the current proposal (when refining) and the new note. The client holds the proposal; saving updates only `steps.content` and `ingredients.note` by id. Simple, cheap per round, keeps all ids. AI sees only the latest note, but earlier notes are already reflected in the proposal it gets.
2. Refine as a conversation: every round resends the whole exchange. Best context for AI, but each round grows in cost and time. Saving the same as 1.
3. Save through the existing `updateRecipe`. No new save code, but it deletes and reinserts ingredients and steps with new ids, which loses shopping list ticks and prep ticks. Rejected.

Review screen layouts considered (mockups): A inline changes (picked), B new text with highlighted amounts and "show original" per step, C original and new text one under the other. A shows fastest where AI touched the text, which is the point of the screen.

## Design

### Entry

- New item "Vylepšit pomocí AI" (Tabler sparkles icon) in the "…" menu of the detail photo bar (`components/recipes/recipe-hero.tsx`), between "Upravit" and the separator. Links to `/recipes/[id]/upgrade`.
- The menu item is always shown. Without `ANTHROPIC_API_KEY` the upgrade page shows the same error as import ("Chybí ANTHROPIC_API_KEY v .env.").

### Page `/recipes/[id]/upgrade`

- Server page: `requireDevice()`, loads the recipe with ingredients and steps (as the edit page does), `notFound()` when missing. Renders a client component with the recipe.
- On mount the client asks for the first proposal and shows a waiting state ("AI upravuje recept…" with spinner). On error: the message and a "Zkusit znovu" button.
- Header like the editor pages: eyebrow "Vylepšení pomocí AI", title = recipe name, back to the detail.

### Review screen (layout A)

- Summary line: "Změněno X z Y kroků".
- Every step as a card "Krok N". A changed step shows the word diff of saved text vs proposal: removed parts struck through (danger colour), added parts highlighted (nori-light). The raw text is diffed, so the braces are visible (`{150 g} cukru`). An unchanged step shows "Beze změny" instead of its text.
- Ingredient notes: a section "Poznámky u surovin" listing only the ingredients whose note changed or was added (a new note shows as all added), same diff, with the ingredient name as label. Hidden when none changed.
- When nothing changed at all: "AI nenašla nic k doplnění." and "Uložit" disabled.
- Below: textarea "Poznámky pro AI" (placeholder e.g. "např. máslo v kroku 4 je jen na vymazání formy"), button "Doladit" (disabled while the note is blank or a request runs) and primary button "Uložit".
- "Doladit" sends the note, shows the waiting state on the buttons (the previous proposal stays visible), replaces the proposal with the new one and clears the note. The diff is always saved recipe vs latest proposal.
- "Uložit" saves and redirects to the detail. Pending and error states as in other forms.
- Word diff: the `diff` npm package (`diffWords`), computed in the browser. Pure helper that turns two texts into segments `{ text, kind: "same" | "added" | "removed" }`, unit-tested.

### Server actions (`lib/actions/upgrade-recipe.ts`)

- `proposeRecipeUpgrade(recipeId, refine?: { proposal, note })` – `requireDevice()`, loads the recipe from the DB (the client never supplies the original), calls Claude, returns `{ ok: true, proposal } | { ok: false, error }`.
- `applyRecipeUpgrade(recipeId, proposal)` – `requireDevice()`, checks that every step id and ingredient id in the proposal belongs to the recipe and that the proposal covers exactly the recipe's step ids; otherwise returns an error "Recept se mezitím změnil, načti vylepšení znovu." In one transaction updates `steps.content` and `ingredients.note` (blank note -> NULL) by id. Then `revalidatePath` of the detail and `redirect`.
- Proposal shape: `{ steps: { id: number; content: string }[]; ingredientNotes: { id: number; note: string | null }[] }`. AI returns all steps (same ids, same order) and all ingredient notes; the action validates the ids against the recipe and returns "AI vrátila neplatný návrh, zkus to znovu." when they do not match. Empty step content is invalid too, and so is a blank or NULL note for an ingredient whose saved note is not empty (AI must not remove notes). A NULL saved note may become text. `applyRecipeUpgrade` runs the same validation.
- No server check of the amounts themselves (Claude's call): checking that the numbers in `{}` match the ingredient list would reject correct proposals, e.g. after the note "máslo v kroku 4 je jen na formu" a step holds only part of the butter. The review diff is the safeguard, so its marks have to be easy to read on a phone.
- Testable helpers (message building, proposal validation, applying in a transaction) live in a plain module (`lib/recipes/recipe-upgrade.ts`), not in the `"use server"` file.

### AI call

- Same setup as import: `@anthropic-ai/sdk`, `client.beta.messages.parse` with a Zod output format, same model, server-side fallback and effort as `importRecipe`.
- The scalable-amount rules ("Přepočítávaná množství" section and its examples) move from the import prompt into a shared module and are used by both prompts unchanged, so the two cannot drift.
- Upgrade system prompt (Czech, like import): you get a saved recipe with ingredient list (id, name, amount, unit, note) and steps (id, text); add the amount of each ingredient into the step where it is used, as `{…}`; adjust case, word order and wording only as needed; keep the meaning, do not add or remove information or steps; when an ingredient is used in several steps and the split is not clear from the recipe, leave its amount out; wrap amounts already present in steps and notes; you may add a short note to an ingredient without one when it helps (e.g. how its amount splits between steps), but never remove or empty an existing note; do not touch anything else; return every step and every ingredient note with its id.
- User message: the saved recipe; when refining also the current proposal and the user's note, which takes precedence over the rules (as import instructions do).
- Error handling shared with import (auth, rate limit, API error, refusal, max tokens): extract import's error mapping into a helper both use.

### Tests

- Unit: diff segments helper, message building (with and without refine), proposal validation (unknown id, missing step, extra step, blank content, removed note, new note allowed), apply in a transaction (updates only content and notes, ids unchanged, foreign ids rejected).
- Component: review screen with a changed step, an unchanged step, a changed ingredient note, the nothing-changed state, "Doladit" disabled with a blank note.
- E2E: the fake Anthropic API (`e2e/fake-anthropic-api.mjs`) also answers the upgrade request (recognised by its system prompt); a spec creates a recipe, opens "Vylepšit pomocí AI", sees an inline change, saves, sees the new step text in the detail, deletes the recipe.
- Docs: a short "AI recipe upgrade" section in `CLAUDE.md`; tick the roadmap item.

## Left to the builder

- Exact styling of the diff marks and cards (follow the detail and editor styles; mockup A as the guide), tips column content on xl (can be empty or a short explanation).
- Whether the first request starts from `useEffect` or a transition kicked off on mount, as long as it runs once (React strict mode double mount must not send two requests, or the second is ignored).
- Wording of loading and error messages beyond those named above.
- How the step text inside a diff wraps and whether whitespace-only changes are ignored.
