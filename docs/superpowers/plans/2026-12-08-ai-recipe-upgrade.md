# AI Recipe Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From the recipe detail, let AI add scalable `{…}` amounts from the ingredient list into the steps (and notes), review the change inline, refine it with a note, and save it in place.

**Architecture:** A page `/recipes/[id]/upgrade` renders a client component that calls the server action `proposeRecipeUpgrade` (Claude with a Zod output format, rules shared with import) and shows a word diff per step. `applyRecipeUpgrade` validates the proposal against the recipe and updates `steps.content` and `ingredients.note` by id in one transaction, so ids stay unchanged.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle + SQLite, `@anthropic-ai/sdk` (`beta.messages.parse` + `betaZodOutputFormat`), Zod 4, `diff` (new), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-ai-recipe-upgrade-design.md`

## Global Constraints

- Every server action calls `requireDevice()` first. Files with `"use server"` export only async actions; helpers live in plain modules.
- Same model call setup as `importRecipe`: `model: "claude-sonnet-5-5"`, `max_tokens: 16000`, `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`, `output_config.effort: "low"`.
- Prompts and UI copy are Czech; code, comments, commits and docs English. No em dash anywhere; arrows as `->`.
- Ids of steps and ingredients never change in this feature (no delete-and-reinsert).
- AI never changes ingredient names, amounts, units, recipe name, portions, prep time, tags, photo, or step count/order. It may add a note to an ingredient without one; it may never blank an existing note.
- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (AGENTS.md).
- Copy: menu "Vylepšit pomocí AI"; eyebrow "Vylepšení pomocí AI"; waiting "AI upravuje recept…"; retry "Zkusit znovu"; summary "Změněno X z Y kroků"; unchanged step "Beze změny"; section "Poznámky u surovin"; nothing changed "AI nenašla nic k doplnění."; textarea label "Poznámky pro AI", placeholder "např. máslo v kroku 4 je jen na vymazání formy"; buttons "Doladit", "Uložit"; errors "AI vrátila neplatný návrh, zkus to znovu." and "Recept se mezitím změnil, načti vylepšení znovu."

## Review Focus

1. Strict mode double mount fires the first proposal twice -> exactly one request reaches `proposeRecipeUpgrade` (Task 5 test).
2. A recipe edited in another tab between proposal and save (ids gone) -> save refuses with "Recept se mezitím změnil…" and writes nothing (Task 2 test).
3. AI returns a blank or NULL note for an ingredient that had a note -> proposal rejected, not saved as a deleted note (Task 2 test).
4. A recipe with zero steps or zero ingredients -> proposal shape with empty arrays is valid, screen shows "AI nenašla nic k doplnění." (Task 2 and Task 5 tests).
5. "Doladit" while a request runs or with a whitespace-only note -> button disabled, no request (Task 5 test).

---

### Task 1: Share the scalable-amount rules and Anthropic error mapping with import

**Files:**

- Create: `lib/import/scalable-amount-rules.ts`, `lib/ai/anthropic-errors.ts`, `lib/ai/anthropic-errors.test.ts`
- Modify: `lib/actions/import-recipe.ts`

**Interfaces:**

- Produces: `SCALABLE_AMOUNT_RULES: string` (the whole "## Přepočítávaná množství (POVINNÉ)" section of today's import prompt, from its heading to and including the "Než odpověď vrátíš…" paragraph, verbatim). `describeAnthropicError(error: unknown): string | null` returns the import's current messages for `AuthenticationError` ("Neplatný API klíč."), `RateLimitError` ("Příliš mnoho požadavků, zkus to za chvíli."), `APIError` (`Chyba AI (${status}): ${message}`), `null` otherwise.

- [ ] **Step 1: Write the failing test** `lib/ai/anthropic-errors.test.ts`: construct `new Anthropic.AuthenticationError(401, {}, "x", new Headers())` etc. (check the constructor signature in `node_modules/@anthropic-ai/sdk`), assert the three messages above and `describeAnthropicError(new Error("x")) === null`.
- [ ] **Step 2: Run** `npx vitest run lib/ai/anthropic-errors.test.ts` -> FAIL (module missing).
- [ ] **Step 3: Implement** both modules; `import-recipe.ts` interpolates `SCALABLE_AMOUNT_RULES` into its prompt (the resulting prompt string must be byte-identical to today's) and in its `catch` returns `{ ok: false, error }` when `describeAnthropicError` gives a message, else rethrows.
- [ ] **Step 4: Run** `npx vitest run lib/ai lib/import && npm run typecheck` -> PASS.
- [ ] **Step 5: Commit** `Share scalable amount rules and AI error messages`

### Task 2: Upgrade proposal domain module

**Files:**

- Create: `lib/recipes/recipe-upgrade.ts`, `lib/recipes/recipe-upgrade.test.ts`

**Interfaces:**

- Produces:
  - `type UpgradeRecipe = { name: string; ingredients: { id: number; name: string; amount: number | null; unit: string; note: string | null }[]; steps: { id: number; content: string }[] }`
  - `type UpgradeProposal = { steps: { id: number; content: string }[]; ingredientNotes: { id: number; note: string | null }[] }`
  - `loadUpgradeRecipe(recipeId: number): UpgradeRecipe | null` (sync Drizzle read: ingredients by `id` asc, steps by `stepOrder` asc; null when the recipe does not exist)
  - `buildUpgradeMessage(recipe: UpgradeRecipe, refine?: { proposal: UpgradeProposal; note: string }): string`
  - `validateUpgradeProposal(recipe: UpgradeRecipe, proposal: UpgradeProposal): boolean`
  - `applyUpgradeProposal(recipeId: number, proposal: UpgradeProposal): "saved" | "stale"`

Message format (the E2E fake API in Task 6 parses it): `Recept:\n<recept>${JSON.stringify(recipe)}</recept>`; with refine add `\n\nAktuální návrh:\n<navrh>${JSON.stringify(proposal)}</navrh>\n\nPoznámka uživatele k návrhu (má přednost před pravidly):\n${note.trim()}`.

Validation rules: proposal step ids equal the recipe step ids in the same order; every step content non-blank after trim; `ingredientNotes` ids are exactly the recipe ingredient ids (any order); for an ingredient whose saved note is non-blank, the proposed note must be non-blank.

`applyUpgradeProposal` loads the recipe itself, returns `"stale"` when it is missing or `validateUpgradeProposal` fails, otherwise in one `db.transaction` updates `steps.content` (trimmed) and `ingredients.note` (trimmed, blank -> NULL) by id, both also filtered by `recipeId`, and returns `"saved"`.

- [ ] **Step 1: Write the failing tests** (DB tests like `lib/actions/cook-notes.test.ts`, insert recipe + ingredients + steps directly):
  - `loadUpgradeRecipe` returns steps in `stepOrder` order and `null` for an unknown id.
  - `buildUpgradeMessage` contains `<recept>` with the JSON; without refine contains no `<navrh>`; with refine contains `<navrh>` and the trimmed note.
  - `validateUpgradeProposal`: true for an exact echo; false for unknown step id, missing step, extra step, swapped step order, blank content, unknown ingredient id, missing ingredient, saved note "zralé" -> `null`, saved note "zralé" -> `"  "`; true for saved `null` -> `"{1} do těsta"`; true for a recipe with no steps and no ingredients and an empty proposal.
  - `applyUpgradeProposal`: updates content and notes, step and ingredient ids unchanged, other columns (amount, unit, stepOrder) unchanged; returns `"stale"` and writes nothing when a step id belongs to another recipe or the recipe was deleted.
- [ ] **Step 2: Run** `npx vitest run lib/recipes/recipe-upgrade.test.ts` -> FAIL.
- [ ] **Step 3: Implement** `lib/recipes/recipe-upgrade.ts`.
- [ ] **Step 4: Run** the same command -> PASS.
- [ ] **Step 5: Commit** `Validate and apply recipe upgrade proposals`

### Task 3: Server actions

**Files:**

- Create: `lib/actions/upgrade-recipe.ts`, `lib/actions/upgrade-recipe.test.ts`

**Interfaces:**

- Consumes: Task 1 `SCALABLE_AMOUNT_RULES`, `describeAnthropicError`; Task 2 everything.
- Produces:
  - `type ProposeResult = { ok: true; proposal: UpgradeProposal } | { ok: false; error: string }`
  - `proposeRecipeUpgrade(recipeId: number, refine?: { proposal: UpgradeProposal; note: string }): Promise<ProposeResult>`
  - `applyRecipeUpgrade(recipeId: number, proposal: UpgradeProposal): Promise<{ error: string }>` (on success it redirects to `/recipes/${recipeId}` after `revalidatePath` of that path, so it only ever returns an error)

`proposeRecipeUpgrade`: `requireDevice()`; missing `ANTHROPIC_API_KEY` -> `{ ok: false, error: "Chybí ANTHROPIC_API_KEY v .env." }`; `loadUpgradeRecipe` null -> `{ ok: false, error: "Recept neexistuje." }`; call Claude with the Global Constraints setup, a Zod schema matching `UpgradeProposal` (field descriptions in Czech), the system prompt below and `buildUpgradeMessage`; refusal / max_tokens / no parsed output -> same messages as import; `validateUpgradeProposal` false -> "AI vrátila neplatný návrh, zkus to znovu."; API errors via `describeAnthropicError`.

System prompt (Czech; write it out, it is spec content; it starts with "Jsi asistent, který vylepšuje uložený recept", the E2E fake API recognises that phrase): role = assistant improving a saved recipe in a Czech recipe app; input = recipe JSON with ingredients (id, name, amount, unit, note) and steps (id, content); task = put the amount of each ingredient into the step where it is used, as `{…}`; may change grammatical case, word order and wording only as needed, keep meaning, do not add or remove information or steps; when an ingredient is used in several steps and the split is not clear, leave its amount out; may add a short note to an ingredient without one when it helps (e.g. the split), never remove or empty an existing note; wrap amounts already in steps and notes; return every step and every ingredient note with its id in the same order; then `SCALABLE_AMOUNT_RULES`; a user note in the message takes precedence over these rules.

`applyRecipeUpgrade`: `requireDevice()`; `"stale"` -> `{ error: "Recept se mezitím změnil, načti vylepšení znovu." }`; `"saved"` -> `revalidatePath` + `redirect`.

- [ ] **Step 1: Write the failing tests** (mock `next/headers`, `next/navigation`, `next/cache` as in `cook-notes.test.ts`): `applyRecipeUpgrade` saves and throws `NEXT_REDIRECT /recipes/{id}` with `revalidatePath` called; returns the stale error for a foreign step id; both actions reject without a device cookie; `proposeRecipeUpgrade` returns the API key error when `ANTHROPIC_API_KEY` is unset and "Recept neexistuje." for an unknown id (with a key set; no network call happens before the recipe check).
- [ ] **Step 2: Run** `npx vitest run lib/actions/upgrade-recipe.test.ts` -> FAIL.
- [ ] **Step 3: Implement** `lib/actions/upgrade-recipe.ts`.
- [ ] **Step 4: Run** the same command and `npm run typecheck` -> PASS.
- [ ] **Step 5: Commit** `Propose and apply recipe upgrades with AI`

### Task 4: Word diff helper

**Files:**

- Create: `lib/recipes/text-diff.ts`, `lib/recipes/text-diff.test.ts`
- Modify: `package.json`, `package-lock.json` (`npm install diff`; check its bundled types and the `diffWords` result shape in `node_modules/diff`)

**Interfaces:**

- Produces: `type DiffSegment = { text: string; kind: "same" | "added" | "removed" }`; `diffText(before: string, after: string): DiffSegment[]`; `hasTextChanged(before: string | null, after: string | null): boolean` (compares trimmed, `null` = `""`).

- [ ] **Step 1: Write the failing tests:** `diffText("Přidejte mouku.", "Přidejte {250 g} mouky.")` contains a `removed` segment with "mouku" and an `added` segment containing "{250 g}" and "mouky", and joining `same`+`added` texts gives the new string, joining `same`+`removed` gives the old one; identical texts give one `same` segment; `diffText("", "{1} do těsta")` is one `added` segment; `hasTextChanged(null, " ")` false, `hasTextChanged("a", "a ")` false, `hasTextChanged("a", "b")` true.
- [ ] **Step 2: Run** `npx vitest run lib/recipes/text-diff.test.ts` -> FAIL.
- [ ] **Step 3: Implement** with `diffWords`.
- [ ] **Step 4: Run** -> PASS.
- [ ] **Step 5: Commit** `Add word diff helper`

### Task 5: Upgrade page, review screen and menu item

**Files:**

- Create: `app/(app)/recipes/[id]/upgrade/page.tsx`, `components/recipes/recipe-upgrade.tsx`, `components/recipes/recipe-upgrade.test.tsx`
- Modify: `components/recipes/recipe-hero.tsx` (menu item)

**Interfaces:**

- Consumes: Task 2 `UpgradeRecipe`, `UpgradeProposal`, `loadUpgradeRecipe`; Task 3 actions; Task 4 `diffText`, `hasTextChanged`.
- Produces: `RecipeUpgrade({ recipeId, recipe }: { recipeId: number; recipe: UpgradeRecipe })` client component.

Page: `requireDevice()`, `loadUpgradeRecipe(Number(id))`, `notFound()` when null, `PageTransition` + `RecipeEditorLayout` with `PageHeader eyebrow="Vylepšení pomocí AI" title={recipe.name}` and a back link to `/recipes/{id}` as `action`, tips can be a short explanation. Menu: `DropdownMenuItem asChild` with `Link href={`/recipes/${id}/upgrade`}`, `IconSparkles`, text "Vylepšit pomocí AI", right after "Upravit".

Component behaviour: on mount requests the first proposal once (guard with a ref so a strict mode remount does not send a second request); waiting state "AI upravuje recept…" with `Spinner`; first-load error shows the message and "Zkusit znovu". Review per the spec, layout A: summary, one card "Krok N" per step (changed -> diff with removed `line-through text-danger`, added highlighted in nori-light; unchanged -> "Beze změny"), "Poznámky u surovin" with only changed notes labelled by ingredient name, nothing changed -> "AI nenašla nic k doplnění." and "Uložit" disabled. Textarea "Poznámky pro AI"; "Doladit" disabled when the note is blank or any request runs, sends `{ proposal, note }`, keeps the old proposal visible while waiting, replaces it and clears the note on success, shows the error under the buttons on failure. "Uložit" calls `applyRecipeUpgrade` (rethrow the redirect with `unstable_rethrow` like `recipe-form.tsx`), shows the returned error. Diff marks must be easy to read on a phone.

- [ ] **Step 1: Write the failing tests** (jsdom, mock `@/lib/actions/upgrade-recipe`): first request sent once even when rendered in `<StrictMode>`; shows "AI upravuje recept…" while pending; renders "Změněno 1 z 2 kroků", the removed and added text of the changed step and "Beze změny" for the other; shows "Poznámky u surovin" with an added note and hides the section when no note changed; nothing changed -> "AI nenašla nic k doplnění." and "Uložit" disabled; "Doladit" disabled for " " and enabled for text, clicking sends `{ proposal, note }` and clears the field; error from the first request shows "Zkusit znovu" which requests again; `applyRecipeUpgrade` error is shown.
- [ ] **Step 2: Run** `npx vitest run components/recipes/recipe-upgrade.test.tsx` -> FAIL.
- [ ] **Step 3: Implement** page, component and menu item.
- [ ] **Step 4: Run** `npx vitest run components/recipes && npm run typecheck && npm run lint` -> PASS.
- [ ] **Step 5: Commit** `Review and save AI recipe upgrades`

### Task 6: E2E, docs and roadmap

**Files:**

- Modify: `e2e/fake-anthropic-api.mjs`, `CLAUDE.md`, `docs/superpowers/plans/2026-11-21-umai-roadmap.md`
- Create: `e2e/upgrade.spec.ts`

Fake API: when the request's `system` contains "vylepšuje uložený recept" (Task 3), parse the JSON between `<recept>` and `</recept>` in the user message and answer with `{ steps: recipe.steps.map(s => ({ id: s.id, content: s.content + " Přidejte {1} lžíci." })), ingredientNotes: recipe.ingredients.map(i => ({ id: i.id, note: i.note })) }`; otherwise the existing import answer. Update the header comment.

- [ ] **Step 1: Write the spec** `e2e/upgrade.spec.ts`: pair, create a recipe by hand (like `cook-notes.spec.ts`) with step "Udělej to.", open it, "Další možnosti" -> "Vylepšit pomocí AI", expect "Změněno 1 z 1 kroků" and the added text "{1} lžíci." visible, click "Uložit", expect the detail URL and the step text "Udělej to. Přidejte 1 lžíci." (scalable text renders without braces; check how `ScalableText` displays it), then `deleteOpenRecipe`.
- [ ] **Step 2: Run** `npm run test:e2e -- upgrade.spec.ts` -> FAIL before the fake API change, then extend the fake API.
- [ ] **Step 3: Run** `npm run test:e2e` -> all PASS.
- [ ] **Step 4: Docs:** `CLAUDE.md` section "AI recipe upgrade" (3-5 lines: page, actions, shared rules, in-place save keeps ids, AI may add but not remove notes); tick the roadmap item.
- [ ] **Step 5: Run** `npm run format:check && npm run lint && npm run typecheck && npm test` -> PASS.
- [ ] **Step 6: Commit** `Test and document the AI recipe upgrade`
