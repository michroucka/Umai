# Ingredient Check-off in the Recipe Detail Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ingredients in the recipe detail can be ticked as "nachystáno"; the ticks survive leaving the recipe and reloading, per recipe on this device, until cooking finishes or 12 hours pass.

**Architecture:** A pure storage module reads and writes one `localStorage` entry per recipe (validated with zod, expiring after 12 h). A hook keeps the checked ids in state, loaded lazily like `TimersProvider` and shown only after hydration. `RecipeIngredientList` gets an optional leading circle button per row and an "Odškrtnout vše" button; `RecipeDetail` wires the hook. Cook mode clears the entry at "Dobrou chuť!".

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind v4, zod, Vitest + Testing Library (jsdom), `@tabler/icons-react`.

**Spec:** `docs/superpowers/specs/2026-12-07-detail-ingredient-checkoff-design.md`

## Global Constraints

- Branch `detail-ingredient-checkoff`, one commit per task, no Co-Authored-By trailer.
- No em dash (U+2014) and no `U+2192` anywhere; use `–` or `-` and `->`.
- Self-documenting names; comments only for the "why". 4-space indent, Prettier (`npm run format`).
- Expiry: 12 hours after the last change (`PREP_CHECKS_TTL_MS = 12 * 60 * 60 * 1000`).
- Cook mode keeps its own checklist state (`cook-mode.tsx`), starting empty; it never shows or changes the detail's ticks, except clearing them at "Dobrou chuť!".
- Copy: button "Odškrtnout vše"; checkbox name `Nachystáno: {ingredient name}`.

## Review Focus

- First render on the server and the client must match (no `localStorage` on the server): rows render unchecked until hydrated. -> Task 2 test "starts unchecked before hydration" is not testable in jsdom; Task 2 uses the `useSyncExternalStore` hydrated flag exactly like `TimersProvider`, reviewer checks it.
- A recipe edited after ticking (ingredient deleted, ids change): stale ids must not count, and "Odškrtnout vše" must not show for them. -> Task 3 test "ignores checked ids of missing ingredients".
- `localStorage` throwing (private mode, quota): reading gives no ticks, writing fails silently. -> Task 1 tests.
- Two recipes keep separate ticks. -> Task 1 test.
- Spoon amounts in the detail keep their conversion button next to the new check button. -> Task 3 test.

---

### Task 1: Prep check storage

**Files:**

- Create: `lib/recipes/prep-checks.ts`, `lib/recipes/prep-checks.test.ts`

**Interfaces:**

- Produces:
  - `PREP_CHECKS_TTL_MS: number`
  - `prepChecksKey(recipeId: number): string` – `umai.prep-checks.{recipeId}`
  - `readPrepChecks(storage: Storage, recipeId: number, now: number): number[]` – ids, or `[]` for missing, corrupt, expired data or a throwing storage.
  - `writePrepChecks(storage: Storage, recipeId: number, ingredientIds: number[], now: number): void` – stores `{ version: 1, ingredientIds, updatedAt: now }`; an empty list removes the entry; swallows storage errors.
  - `clearPrepChecks(storage: Storage, recipeId: number): void`

- [x] **Step 1: Write the failing tests** (use `localStorage` from jsdom or a small in-memory `Storage` fake)

- "reads back what was written": write `[3, 5]` at `now = 1000`, read at `now = 2000` -> `[3, 5]`.
- "keeps recipes apart": write recipe 1 `[3]`, recipe 2 `[4]` -> reads give `[3]` and `[4]`.
- "expires 12 hours after the last change": read at `1000 + PREP_CHECKS_TTL_MS` -> `[3, 5]`; at `1000 + PREP_CHECKS_TTL_MS + 1` -> `[]`.
- "removes the entry when nothing is checked": write `[]` -> `storage.getItem(prepChecksKey(1))` is `null`.
- "ignores corrupt data": `setItem(prepChecksKey(1), "{")` and `'{"version":1,"ingredientIds":"x"}'` -> `[]`.
- "clears a recipe": write, `clearPrepChecks`, read -> `[]`.
- "survives a throwing storage": a `Storage` whose `getItem`/`setItem` throw -> read gives `[]`, write does not throw.

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run lib/recipes/prep-checks.test.ts`
Expected: FAIL, module missing.

- [x] **Step 3: Implement `lib/recipes/prep-checks.ts`** with a zod schema like `lib/timers/timer-storage.ts` (`ingredientIds: z.array(z.number().int())`, `updatedAt: z.number()`).

- [x] **Step 4: Run the tests and verify they pass**

Run: `npx vitest run lib/recipes/prep-checks.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add lib/recipes/prep-checks.ts lib/recipes/prep-checks.test.ts
git commit -m "Store prepared ingredient ticks per recipe for 12 hours"
```

---

### Task 2: `usePrepChecks` hook

**Files:**

- Create: `hooks/use-prep-checks.ts`, `hooks/use-prep-checks.test.ts`

**Interfaces:**

- Consumes: `readPrepChecks`, `writePrepChecks`, `clearPrepChecks` (Task 1).
- Produces: `usePrepChecks(recipeId: number): { checkedIds: ReadonlySet<number>; toggle: (ingredientId: number) => void; clear: () => void }` – `"use client"` hook. Initial state read lazily from `window.localStorage` (`[]` when `window` is undefined); `checkedIds` is empty until hydrated (`useSyncExternalStore(subscribeToNothing, () => true, () => false)` like `components/timers/timers-provider.tsx`). Every `toggle`/`clear` writes with `Date.now()`.

- [x] **Step 1: Write the failing tests** (`// @vitest-environment jsdom`, `renderHook`, `act`, clear `localStorage` in `beforeEach`)

- "loads ticks saved earlier": `writePrepChecks(localStorage, 7, [2], Date.now())`, `renderHook(() => usePrepChecks(7))` -> `checkedIds` has `2`.
- "toggles and saves": `toggle(2)` -> has `2` and `readPrepChecks(localStorage, 7, Date.now())` is `[2]`; `toggle(2)` again -> empty and read is `[]`.
- "clear removes all ticks": toggle `2` and `3`, `clear()` -> empty, read `[]`.

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run hooks/use-prep-checks.test.ts`
Expected: FAIL, module missing.

- [x] **Step 3: Implement `hooks/use-prep-checks.ts`**

- [x] **Step 4: Run the tests and verify they pass**

Run: `npx vitest run hooks/use-prep-checks.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add hooks/use-prep-checks.ts hooks/use-prep-checks.test.ts
git commit -m "Add a hook for prepared ingredient ticks"
```

---

### Task 3: Check buttons in the detail ingredient list

**Files:**

- Modify: `components/recipes/recipe-ingredient-list.tsx`, `components/recipes/recipe-detail.tsx`
- Test: `components/recipes/recipe-ingredient-list.test.tsx` (new)

**Interfaces:**

- Consumes: `usePrepChecks` (Task 2), `IngredientAmount` (same file).
- Produces: `RecipeIngredientList({ ingredients, portionsFactor, prepChecks }: { ingredients: Ingredient[]; portionsFactor: number; prepChecks?: { checkedIds: ReadonlySet<number>; onToggle: (ingredientId: number) => void; onClear: () => void } })`. Without `prepChecks` the list renders as today (other callers and tests stay unchanged). `RecipeDetail` passes `usePrepChecks(recipe.id)` mapped to `{ checkedIds, onToggle: toggle, onClear: clear }`.

UI: a `button` with `role="checkbox"`, `aria-checked`, `aria-label={`Nachystáno: ${ingredient.name}`}` before the amount; hit area at least 44 px (`size-11`, negative margin so the row height stays) around the 26 px circle drawn like the cook checklist (`size-6.5 rounded-full border-2 border-line`, checked `border-nori-light bg-nori-light`, `IconCheck` `size-3.75 stroke-3 text-ink` scaling `scale-0` -> `scale-100` with `ease-spring`). A checked row gets `line-through decoration-rice-dim opacity-45` on the amount and the name (with `transition-opacity duration-300`), like `cook-ingredient-checklist.tsx`. "Odškrtnout vše" is a small `text-rice-dim` button at the right of the "Suroviny" heading (heading row `flex items-baseline justify-between`), rendered only while at least one checked id belongs to `ingredients`.

- [x] **Step 1: Write the failing tests** (`// @vitest-environment jsdom`)

- "renders no check buttons without prepChecks": `queryByRole("checkbox")` is null.
- "shows and toggles a check": with `checkedIds = new Set([1])` and a `vi.fn()` `onToggle`, the checkbox `Nachystáno: Olej` has `aria-checked="true"`; clicking `Nachystáno: Cukr` calls `onToggle(2)`.
- "keeps the spoon conversion next to the check": ingredient `{ amount: 1, unit: "lžíce", name: "Olej" }` with `prepChecks` -> both the checkbox and the button `1 lžíce, převést` exist.
- "offers Odškrtnout vše only while something is checked": empty set -> no `Odškrtnout vše`; `new Set([1])` -> clicking it calls `onClear`.
- "ignores checked ids of missing ingredients": `checkedIds = new Set([99])` -> no `Odškrtnout vše`, every checkbox `aria-checked="false"`.

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run components/recipes/recipe-ingredient-list.test.tsx`
Expected: FAIL, no checkboxes rendered.

- [x] **Step 3: Implement the list changes and wire `usePrepChecks` in `RecipeDetail`**

- [x] **Step 4: Run all tests and verify they pass**

Run: `npm test`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add components/recipes/recipe-ingredient-list.tsx components/recipes/recipe-ingredient-list.test.tsx components/recipes/recipe-detail.tsx
git commit -m "Tick prepared ingredients in the recipe detail"
```

---

### Task 4: Clear at "Dobrou chuť!", docs and full checks

**Files:**

- Modify: `components/recipes/cook-mode.tsx` (the effect that calls `recordCook` also calls `clearPrepChecks(window.localStorage, recipe.id)`), `components/recipes/cook-mode.test.tsx`
- Modify: `CLAUDE.md` (under "Favorites and cooks": detail ticks mean "nachystáno", stored per recipe in `localStorage` by `lib/recipes/prep-checks.ts`, expire after 12 h, cleared at "Dobrou chuť!"; cook mode's checklist means "přidáno" and stays separate), `docs/superpowers/plans/2026-11-21-umai-roadmap.md` (tick the item), this plan (tick steps).

- [x] **Step 1: Write the failing test** in `cook-mode.test.tsx`: with `writePrepChecks(localStorage, recipe.id, [1], Date.now())`, step through to "Dobrou chuť!" -> `readPrepChecks(localStorage, recipe.id, Date.now())` is `[]`. Follow how the existing tests reach the done screen and mock `recordCook`.

- [x] **Step 2: Run it to verify it fails**

Run: `npx vitest run components/recipes/cook-mode.test.tsx`
Expected: FAIL, the ticks are still stored.

- [x] **Step 3: Implement the clear and update the docs**

- [x] **Step 4: Run all checks**

Run: `npm run format:check && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`
Expected: all pass.

- [x] **Step 5: Check by hand** at 375 px on a scratch database (`DATABASE_PATH`, `next start`): tick two ingredients in a recipe, reload -> still ticked; another recipe -> nothing ticked; spoon amount still opens the popover; "Odškrtnout vše" clears; tick again, cook to "Dobrou chuť!", back in the detail -> nothing ticked; the cook checklist starts empty.

- [x] **Step 6: Commit**

```bash
git add components/recipes/cook-mode.tsx components/recipes/cook-mode.test.tsx CLAUDE.md docs
git commit -m "Clear prepared ticks after cooking, document check-off"
```
