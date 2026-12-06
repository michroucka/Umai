# Favorites and Recently Cooked Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Household-wide favorite recipes (heart on card and detail, "Oblíbené" filter chip) and a "Naposledy vařené" strip fed by finished cook-mode sessions.

**Architecture:** A `favorite` column on `recipes` and a `cooks` table (one row per finished cook). Plain module `lib/recipes/cooks.ts` reads and writes cooks; the home page passes recently cooked ids to the client list, which renders a strip and filters favorites on the client with the URL param `?fav=1` (written with `window.history.replaceState`, like `?tag=`). Cook mode calls a `recordCook` action once per session when it reaches the done screen. The heart is a `FavoriteButton` client component with `useOptimistic`, written by the user.

**Tech Stack:** Next.js 16 App Router, React 19 (`useOptimistic`, `useTransition`), Drizzle ORM + better-sqlite3, drizzle-kit, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-favorites-design.md`

## Global Constraints

- UI copy is Czech; code, comments, commits English. No em dash (U+2014) anywhere, arrows as `->`.
- Self-documenting code, comments only for "why".
- Client components must not import DB modules (`db`, `lib/recipes/cooks.ts`, `lib/recipes/tags.ts`); `npm run build` catches it, Vitest does not.
- `"use server"` files export only async actions; testable helpers go in plain modules.
- Every server action and data page calls `requireDevice()`.
- Favorites are shared by all devices (no device id anywhere in this feature).
- Recently cooked strip: at most 6 recipes, distinct, newest cook first; shown only when no search and no filter (tags or favorites) is active.
- Migration generated with `npx drizzle-kit generate` (never hand-written), becomes `drizzle/0006_*.sql`.
- Task 4 is **(user)**: Claude writes only tests and skeletons (`throw new Error("Not implemented")`), never the logic, unless the user says "napiš mi to".

## Review Focus

- The same recipe cooked several times shows once in the strip, at the position of its latest cook. Test in Task 1.
- Deleting a recipe deletes its cooks (cascade), the strip does not reference a missing recipe. Test in Task 1.
- Going back from "Dobrou chuť!" to the last step and forward again records only one cook. Test in Task 2.
- `?fav=1` with no favorites, or favorites plus a tag that none of them has: "Nic takového", never "Zatím žádné recepty / Vytvořit recept". Test in Task 3.
- The favorite action fails (network, revoked device): the heart returns to its previous state and the page does not crash. Test in Task 4.

---

### Task 1: Schema, migration, cook helpers

**Files:**

- Modify: `db/schema.ts`, `lib/actions/get-recipe-details.ts`, `lib/types.ts`
- Create: `drizzle/0006_*.sql` (generated), `lib/recipes/cooks.ts`, `lib/recipes/last-cooked.ts`
- Test: `lib/recipes/cooks.test.ts`, `lib/recipes/last-cooked.test.ts`, `lib/actions/get-recipe-details.test.ts`

**Interfaces:**

- Schema: `recipes.favorite: integer("favorite", { mode: "boolean" }).notNull().default(false)`; `cooks { id integer pk autoincrement, recipeId -> recipes.id cascade not null, cookedAt text not null }` with an index on `recipe_id`.
- Produces (DB, `lib/recipes/cooks.ts`):
  - `insertCook(recipeId: number, cookedAt?: Date): void` – `cookedAt` defaults to now, stored as ISO string.
  - `listRecentlyCookedRecipeIds(limit = 6): Promise<number[]>` – group by recipe, order by `max(cooked_at)` desc.
  - `getLastCookedAt(recipeId: number): Promise<string | null>`.
- Produces (DB-free, `lib/recipes/last-cooked.ts`): `formatLastCooked(cookedAt: string, now: Date): string` – calendar days in the `Europe/Prague` time zone (via `Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" })` date strings), so server and client agree.
- `getRecipeDetails` also returns `lastCookedAt: string | null`; `RecipeWithDetails` gains `lastCookedAt: string | null`.

- [x] **Step 1: Failing tests.** `cooks.test.ts` (DB setup like `lib/actions/delete-recipe.test.ts`): recipes A, B, C; cooks A (day 1), B (day 2), A (day 3) -> `listRecentlyCookedRecipeIds()` is `[A, B]`; with 8 cooked recipes it returns 6; deleting A leaves `[B]` and no cook rows for A; `getLastCookedAt(A)` is the day-3 ISO string, for C `null`. `last-cooked.test.ts` with `now = new Date("2026-12-06T10:00:00Z")`: same day -> `"Naposledy vařeno dnes"`; `"2026-12-05T22:30:00Z"` (23:30 Prague, previous day) -> `"Naposledy vařeno včera"`; `"2026-12-05T23:30:00Z"` (00:30 Prague on Dec 6) -> `"dnes"`; 3 days back -> `"Naposledy vařeno před 3 dny"`; 40 days back -> `"před 40 dny"`. `get-recipe-details.test.ts`: `lastCookedAt` is `null` without cooks, the latest ISO string with two.
- [x] **Step 2:** `npm test -- lib/recipes/cooks lib/recipes/last-cooked lib/actions/get-recipe-details` fails.
- [x] **Step 3:** Schema changes, `npx drizzle-kit generate`, implement both modules and the details change. Fix any type errors from the new `favorite` / `lastCookedAt` fields in existing test fixtures.
- [x] **Step 4:** `npm test`, `npm run typecheck` pass.
- [x] **Step 5:** Commit "Add favorites column and cooks table".

### Task 2: Record a cook, show it on the detail

**Files:**

- Create: `lib/actions/record-cook.ts`
- Modify: `components/recipes/cook-mode.tsx`, `components/recipes/recipe-heading.tsx`
- Test: `lib/actions/record-cook.test.ts`, `components/recipes/cook-mode.test.tsx`, `components/recipes/recipe-heading.test.tsx`

**Interfaces:**

- Consumes: `insertCook`, `formatLastCooked` (Task 1).
- Produces: `recordCook(recipeId: number): Promise<void>` (`"use server"`) – `requireDevice()`, `insertCook`, `revalidatePath("/")` and `revalidatePath(`/recipes/${recipeId}`)`.

- [x] **Step 1: Failing tests.** `record-cook.test.ts`: inserts one cook row for the recipe and revalidates both paths; without a device cookie it throws (redirect) and inserts nothing. `cook-mode.test.tsx` (mock `@/lib/actions/record-cook`): stepping to "Dobrou chuť!" calls `recordCook(recipe.id)` once; going back to the last step and forward again keeps the call count at 1; a rejected `recordCook` still shows "Dobrou chuť!". `recipe-heading.test.tsx`: with `lastCookedAt` yesterday shows "Naposledy vařeno včera"; with `null` no "Naposledy vařeno" text.
- [x] **Step 2:** Run, see failures.
- [x] **Step 3:** Implement. In `CookMode` an effect on `isDone` guarded by a `useRef` flag calls `recordCook(recipe.id).catch(() => {})`. The heading line sits under the meta row in `text-rice-dim text-[.92rem]`; `now` is `new Date()` at render.
- [x] **Step 4:** `npm test`, typecheck, `npm run build`.
- [x] **Step 5:** Commit "Record finished cooks and show the last one".

### Task 3: Home page – favorites chip and recently cooked strip

**Files:**

- Modify: `lib/recipes/filter-recipes.ts`, `components/recipes/tag-filter.tsx`, `components/recipes/recipe-list.tsx`, `components/recipes/recipe-card.tsx`, `app/(app)/page.tsx`
- Create: `components/recipes/recently-cooked.tsx`
- Test: `lib/recipes/filter-recipes.test.ts`, `components/recipes/recipe-list.test.tsx`

**Interfaces:**

- Consumes: `listRecentlyCookedRecipeIds` (Task 1), `recipe.favorite`.
- Produces:
  - `filterRecipes(recipes, { query, tags, favoritesOnly }: { query: string; tags: string[]; favoritesOnly: boolean })`.
  - `TagFilter` props gain `favoritesOnly: boolean` and `onFavoritesChange: (favoritesOnly: boolean) => void`; the "Oblíbené" chip (heart icon + text, `aria-pressed`) comes right after "Vše"; "Vše" clears tags and favorites. The row renders when there are tags or at least one favorite.
  - `RecipeList` props gain `recentlyCookedIds: number[]`.
  - `RecentlyCooked({ recipes }: { recipes: RecipeWithTags[] })`: `<section aria-label="Naposledy vařené">` with heading "Naposledy vařené" and a horizontally scrolling row of `RecipeCard`s, each `w-38 shrink-0` (scroll like the tag row on phones, `-mx-5 px-5`).
  - `RecipeCard` gains an optional `className` for the strip width.

- [x] **Step 1: Failing tests.** `filterRecipes`: `favoritesOnly` keeps only favorites; combined with a tag is AND; `favoritesOnly: false` keeps all. `recipe-list.test.tsx`: clicking "Oblíbené" calls `replaceState` with `?fav=1` and keeps an existing `tag`; `?fav=1` with no favorite recipe shows "Nic takového" and no "Vytvořit recept"; `?fav=1&tag=Asie` where no favorite has Asie shows "Nic takového"; "Vše" clears both; the strip lists recipes in `recentlyCookedIds` order, is absent when the list is empty, when a search is typed and when `?fav=1` or `?tag=` is set; an id not in `recipes` is skipped.
- [x] **Step 2:** Run, see failures.
- [x] **Step 3:** Implement. `writeSelectedTags` becomes a writer for both params (`tag` repeated, `fav=1` or absent). The home page loads `listRecentlyCookedRecipeIds()` in its `Promise.all`.
- [x] **Step 4:** `npm test`, typecheck, lint.
- [x] **Step 5:** Commit "Filter favorites and show recently cooked on the home page".

### Task 4 (user): Favorite toggle action and button

Claude writes the tests and skeletons, explains `useOptimistic`, `useTransition` and server actions with links to the React and Next docs (`node_modules/next/dist/docs/`), then waits. The user writes the logic; Claude reviews.

**Files:**

- Create: `lib/actions/toggle-favorite.ts`, `components/recipes/favorite-button.tsx`
- Test: `lib/actions/toggle-favorite.test.ts`, `components/recipes/favorite-button.test.tsx`

**Interfaces:**

- Produces:
  - `toggleFavorite(recipeId: number, favorite: boolean): Promise<void>` (`"use server"`) – `requireDevice()`, sets `recipes.favorite`, `revalidatePath("/")` and `revalidatePath(`/recipes/${recipeId}`)`.
  - `FavoriteButton({ recipeId, favorite, className }: { recipeId: number; favorite: boolean; className?: string })` (`"use client"`) – `Button variant="glass" size="icon"`, `aria-pressed`, `aria-label` "Přidat do oblíbených" / "Odebrat z oblíbených", `IconHeart` / `IconHeartFilled`.

- [x] **Step 1 (Claude):** Tests. Action: sets `true` then `false`, revalidates both paths, without a device throws and changes nothing. Button (mock the action): shows the pressed state right after the click while the action promise is still pending; the label flips to "Odebrat z oblíbených"; when the action rejects, `aria-pressed` returns to `false` and nothing is thrown to the test; the action is called with `(recipeId, true)`.
- [x] **Step 2 (Claude):** Skeletons with the exact signatures and `throw new Error("Not implemented")`; tests fail. Commit "Add favorite toggle tests and skeleton".
- [ ] **Step 3 (user):** Implement both. Hint for the failure test: an error thrown inside `startTransition` reaches the error boundary, so catch it.
- [ ] **Step 4:** `npm test`, typecheck; Claude reviews.
- [ ] **Step 5:** Commit "Toggle favorites with an optimistic heart".

### Task 5: Place the hearts, seed, E2E, docs

**Files:**

- Modify: `components/recipes/recipe-card.tsx`, `components/recipes/recipe-hero.tsx`, `scripts/seed-dev-data.mjs`, `scripts/seed-dev-data.test.ts`, `CLAUDE.md`, `docs/superpowers/plans/2026-11-21-umai-roadmap.md`
- Create: `e2e/favorites.spec.ts`
- Test: `components/recipes/recipe-card.test.tsx`

**Interfaces:**

- Consumes: `FavoriteButton` (Task 4), `recipe.favorite`.

- [ ] **Step 1: Failing test.** `recipe-card.test.tsx`: the heart button is not inside the card link (`button.closest("a")` is `null`) and has `aria-pressed` matching `recipe.favorite`.
- [ ] **Step 2:** Card: outer `relative` wrapper, the link as before, `FavoriteButton` absolute at the photo's top-right (`top-2 right-2`, smaller glass button). Hero: `FavoriteButton` in the photo bar left of the "…" menu (`flex gap-2` group). Tests pass.
- [ ] **Step 3:** Seed: `favorite: true` on 3 samples, a few `cooks` rows (from `daysAgo`); `clearRecipes` deletes cooks too. Extend the seed test.
- [ ] **Step 4:** `e2e/favorites.spec.ts` (model: `e2e/tags.spec.ts`): create a recipe, open it, tap "Přidat do oblíbených", back home, "Oblíbené" chip -> URL `?fav=1`, recipe listed; open it, go through cook mode to "Dobrou chuť!", close, see "Naposledy vařeno dnes"; home without filter shows it under "Naposledy vařené"; delete the recipe.
- [ ] **Step 5:** `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` (set `E2E_PORT` if 3100 is taken).
- [ ] **Step 6:** CLAUDE.md: a short "Favorites and cooks" note (shared `favorite` column, `cooks` written once per cook-mode session, `?fav=1`). Tick "Favorites and recently cooked" in the roadmap.
- [ ] **Step 7:** Commit "Place favorite hearts, seed favorites, add E2E test".
