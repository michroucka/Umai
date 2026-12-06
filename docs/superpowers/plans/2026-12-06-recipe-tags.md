# Recipe Tags and Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recipes carry free-form tags; the home page filters recipes by tag chips (a recipe must have all selected tags); the AI import suggests tags.

**Architecture:** Two new tables (`tags`, `recipe_tags`) with a normalized key column for uniqueness. A plain module `lib/recipes/tags.ts` normalizes names and reads/writes tags inside the existing recipe transactions, deleting tags no recipe uses. The home page loads recipes with their tags and filters on the client; the selected tags live in the URL (`?tag=A&tag=B`), updated with `window.history.replaceState` so a chip tap does not refetch the page.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle ORM + better-sqlite3, drizzle-kit migrations, react-hook-form + zod, Vitest, Playwright.

**Spec:** roadmap item "Tags and filters" in `docs/superpowers/plans/2026-11-21-umai-roadmap.md`, decisions from the user (2026-12-06): free tags with suggestions of existing ones; multi-select filter with AND, state in the URL; AI import prefers existing tags and may propose a new one when none fits. Mockup (responsive, https://claude.ai/artifact/VnupdyPPHuhCPtUe9FRZMq): chip row under the search (`.chips`, horizontal scroll on phones, wraps from `md`, first chip "Vše"), selected chip `bg-nori text-rice`, unselected `bg-slate text-rice-dim`; detail shows small `bg-nori` tag chips under the meta line. Cards show no tags. The mockup's "Oblíbené" chip belongs to the Favorites feature: leave it out.

## Global Constraints

- UI copy is Czech; code, comments, commits English. No em dash (U+2014) anywhere, arrows as `->`.
- Self-documenting code, comments only for "why".
- Client components must not import DB modules (`db`, `lib/recipes/tags.ts`); Vitest does not catch it, `npm run build` does.
- `"use server"` files export only async actions; testable helpers go in plain modules.
- Every server action and data page calls `requireDevice()`.
- Tag limits: name max 30 characters after trimming, max 10 tags per recipe.
- Migration generated with `npx drizzle-kit generate` (never hand-written), becomes `drizzle/0005_*.sql`.

## Review Focus

- "Česká" vs "česká" vs "ceska" typed in different recipes: one tag, the first spelling wins (key = lowercase without diacritics). Test in Task 1.
- A tag removed from its last recipe (edit or delete) disappears from the chips, the suggestions and the AI prompt. Tests in Tasks 2 and 6.
- `?tag=Neexistuje` in the URL: ignored, all recipes shown, no chip selected. Test in Task 4.
- Tag filter with zero matches: shows "Nic takového" / a hint to change the filter, never "Zatím žádné recepty / Vytvořit recept". Test in Task 4.
- Typing a tag and pressing Save without Enter: the typed text is added as a tag, not lost. Test in Task 3.

---

### Task 1: Schema, migration, tag helpers

**Files:**

- Modify: `db/schema.ts`
- Create: `drizzle/0005_*.sql` (generated), `lib/recipes/tags.ts`, `lib/recipes/tag-names.ts`
- Test: `lib/recipes/tags.test.ts`, `lib/recipes/tag-names.test.ts`

**Interfaces:**

- Produces (DB-free, `lib/recipes/tag-names.ts`, safe for client components):
  - `MAX_TAG_LENGTH = 30`, `MAX_TAGS_PER_RECIPE = 10`
  - `tagKey(name: string): string` – `removeDiacritics(name.trim().toLowerCase())`
  - `normalizeTagNames(names: unknown): string[]` – accepts anything (parsed JSON), keeps strings, trims, collapses inner whitespace, drops empty, cuts to `MAX_TAG_LENGTH`, capitalizes the first letter, dedupes by `tagKey` keeping the first, caps at `MAX_TAGS_PER_RECIPE`.
- Produces (DB, `lib/recipes/tags.ts`; `Tx` = the better-sqlite3 transaction type or `db`):
  - `setRecipeTags(tx, recipeId: number, names: string[]): void` – sync (better-sqlite3 transactions are sync); reuses an existing tag row when the key matches, inserts new ones, replaces the recipe's links.
  - `deleteUnusedTags(tx): void` – deletes tags with no `recipe_tags` row.
  - `listTagNames(): Promise<string[]>` – all tags ordered by number of recipes desc, then name (Czech collation via `localeCompare("cs")` in JS is fine).
  - `getTagsByRecipe(): Promise<Map<number, string[]>>` and `getRecipeTagNames(recipeId: number): Promise<string[]>` – names ordered by name.
- Schema: `tags { id integer pk autoincrement, name text not null, key text not null unique }`, `recipeTags { recipeId -> recipes.id cascade, tagId -> tags.id cascade, primary key (recipeId, tagId) }`.

- [x] **Step 1: Failing tests.** `tag-names.test.ts`: `normalizeTagNames(["  česká ", "Česká", "ceska", "", 5, "a".repeat(40)])` -> `["Česká", "A" + "a".repeat(29)]`; 12 distinct names -> length 10; `normalizeTagNames("x")` and `normalizeTagNames(null)` -> `[]`; `"rychlá   večeře"` -> `"Rychlá večeře"`. `tags.test.ts` (same DB setup as `lib/actions/update-recipe.test.ts`): two recipes tagged `["Česká"]` and `["česká", "Polévka"]` share one `Česká` row; `setRecipeTags` with `[]` then `deleteUnusedTags` removes the orphan; `listTagNames` orders by usage; deleting a recipe cascades its links.
- [x] **Step 2:** `npm test -- lib/recipes/tag` fails (modules missing).
- [x] **Step 3:** Add tables to `db/schema.ts`, run `npx drizzle-kit generate`, implement both modules.
- [x] **Step 4:** Tests pass; `npm run typecheck`.
- [x] **Step 5:** Commit "Add recipe tags tables and helpers".

### Task 2: Save and read tags in the recipe actions

**Files:**

- Modify: `lib/actions/create-recipe.ts`, `lib/actions/update-recipe.ts`, `lib/actions/delete-recipe.ts`, `lib/actions/get-recipe-details.ts`, `lib/types.ts`
- Test: `lib/actions/create-recipe.test.ts`, `update-recipe.test.ts`, `delete-recipe.test.ts`, `get-recipe-details.test.ts`

**Interfaces:**

- Consumes: Task 1 helpers.
- Produces: the form sends `formData.append("tags", JSON.stringify(string[]))`; a missing or invalid `tags` field means no tags. `RecipeWithDetails` gains `tags: string[]`; new type `RecipeWithTags = Recipe & { tags: string[] }`. `getRecipeDetails` returns `{ ingredients, steps, tags }`.

- [x] **Step 1: Failing tests.** create: tags `["polévka", "Polévka", " Rychlovka "]` saved as `["Polévka", "Rychlovka"]`. update: replacing `["A", "B"]` with `["B"]` leaves tag `A` deleted from `tags`. delete: deleting the only recipe tagged `X` removes `X`. get-recipe-details: returns tags sorted by name. Create without a `tags` field still works.
- [x] **Step 2:** Run, see failures.
- [x] **Step 3:** Parse with `normalizeTagNames(JSON.parse(... ?? "[]"))` (catch invalid JSON as `[]`), call `setRecipeTags` inside the existing transactions; update also calls `deleteUnusedTags`; delete-recipe becomes a transaction (delete recipe, `deleteUnusedTags`).
- [x] **Step 4:** `npm test` passes, typecheck.
- [x] **Step 5:** Commit "Save recipe tags in the recipe actions".

### Task 3: Tags field in the recipe form

**Files:**

- Create: `components/recipes/recipe-tags-field.tsx`, test `components/recipes/recipe-tags-field.test.tsx`
- Modify: `components/recipes/recipe-form.tsx`, `components/recipes/recipe-add-flow.tsx`, `app/(app)/recipes/new/page.tsx`, `app/(app)/recipes/[id]/edit/page.tsx`, `components/recipes/recipe-form.test.tsx`

**Interfaces:**

- Consumes: `normalizeTagNames`, `tagKey`, `MAX_TAGS_PER_RECIPE` from `lib/recipes/tag-names.ts`; `RecipeWithDetails.tags`.
- Produces: `RecipeTagsField({ value: string[], onChange(tags: string[]), suggestions: string[] })`. `RecipeForm` props gain `existingTags: string[]`; `RecipeAddFlow({ existingTags })`. Form schema field `tags: z.array(z.string())`, default `[]` / recipe tags / imported tags.

UI: a section "Štítky" in "Základ" after portions. Selected tags as removable chips (`bg-nori text-rice`, remove button `aria-label="Odebrat štítek X"`). A text input labelled "Přidat štítek": Enter or comma adds the typed text (through `normalizeTagNames`), Backspace on empty input removes the last tag. Below it, suggestion chips (`bg-slate text-rice-dim`, buttons) of existing tags not yet selected, filtered by the typed text via `tagKey` substring, at most 8. Input hidden once `MAX_TAGS_PER_RECIPE` is reached. On submit, pending typed text is added before sending (the form reads it via a ref or the field commits on blur; pick one, test it).

The new-recipe page calls `requireDevice()` and `listTagNames()` and passes them down; the edit page too.

- [x] **Step 1: Failing tests** (Testing Library): typing "Česká{Enter}" adds a chip; "ceska{Enter}" when "Česká" is selected adds nothing; clicking suggestion "Polévka" adds it and removes it from suggestions; typing "pol" shows only matching suggestions; remove button removes; recipe-form test: typed-but-not-entered tag is in the submitted `tags` FormData.
- [x] **Step 2:** Run, see failures.
- [x] **Step 3:** Implement; wire into the form, `onSubmit` appends `tags`.
- [x] **Step 4:** `npm test`, typecheck, `npm run build` (catches DB imports in client code).
- [x] **Step 5:** Commit "Add the tags field to the recipe form".

### Task 4: Tag filter on the home page, tags on the detail

**Files:**

- Create: `components/recipes/tag-filter.tsx`, `lib/recipes/filter-recipes.ts` + test `lib/recipes/filter-recipes.test.ts`, `components/recipes/recipe-list.test.tsx`
- Modify: `app/(app)/page.tsx`, `components/recipes/recipe-list.tsx`, `components/recipes/recipe-card.tsx` (type only), `components/recipes/recipe-heading.tsx`

**Interfaces:**

- Consumes: `getTagsByRecipe`, `listTagNames`, `RecipeWithTags`, `tagKey`.
- Produces: `filterRecipes(recipes: RecipeWithTags[], { query: string, tags: string[] }): RecipeWithTags[]` (name search as today, AND on tags compared by `tagKey`). `RecipeList({ recipes: RecipeWithTags[], tags: string[] })`. `TagFilter({ tags: string[], selected: string[], onChange(selected: string[]) })`.

Home: the page loads recipes, `getTagsByRecipe()` and `listTagNames()`. `RecipeList` reads selected tags with `useSearchParams().getAll("tag")`, keeps only names present in `tags` (by `tagKey`), and writes changes with `window.history.replaceState(null, "", url)` (Next syncs `useSearchParams`; see `node_modules/next/dist/docs/app/getting-started/linking-and-navigating.md`, "Native History API"). Chip row only when at least one tag exists: "Vše" (pressed when nothing selected, clears the selection) then the tags; `role="group" aria-label="Filtr štítků"`, chips are buttons with `aria-pressed`. Phones: one scrolling row bleeding to the screen edges (`-mx-5 px-5 overflow-x-auto`, hidden scrollbar); from `md` it wraps. Heading "Výsledky" when a query or tag is active; the empty state for an active filter is "Nic takového" + "Zkus jiný název nebo štítek." with no create button.

Detail: `RecipeHeading` shows the tags under the meta line as links `href={"/?tag=" + encodeURIComponent(name)}`, small chips (`bg-nori text-rice text-[.8rem] px-2.75 py-1.25 rounded-full`), `aria-label` on the list "Štítky".

- [x] **Step 1: Failing tests.** `filterRecipes`: AND of two tags; tag matched case and diacritics insensitive; combined with the name query. `recipe-list.test.tsx` (mock `next/navigation` `useSearchParams`): `?tag=Neexistuje` shows all recipes and "Vše" pressed; selecting a tag with zero matching recipes after a query shows "Nic takového" and no "Vytvořit recept"; clicking a chip calls `window.history.replaceState` with `?tag=...`.
- [x] **Step 2:** Run, see failures.
- [x] **Step 3:** Implement.
- [x] **Step 4:** `npm test`, typecheck, lint.
- [x] **Step 5:** Commit "Filter recipes by tag on the home page".

### Task 5: AI import suggests tags

**Files:**

- Modify: `lib/actions/import-recipe.ts`, `components/recipes/recipe-form.tsx` (`mapImportedToFormValues`), `e2e/fake-anthropic-api.mjs` (`FAKE_RECIPE.tags`)
- Create if useful: `lib/import/import-prompt.ts` + test (plain module building the user message)

**Interfaces:**

- Consumes: `listTagNames`, `normalizeTagNames`.
- Produces: `importedRecipeSchema.tags: z.array(z.string())` with a Czech `.describe`; `ImportedRecipe.tags: string[]`.

Prompt rule (system prompt, new bullet): "tags: 1–4 krátké štítky (kategorie, kuchyně, typ jídla, např. Polévka, Česká, Rychlovka). Přednostně vyber ze seznamu existujících štítků v přesném znění; nový navrhni jen, když žádný existující nesedí." The existing list goes into the user message (`Existující štítky: A, B, C` or `Existující štítky: žádné`), since `SYSTEM_PROMPT` stays constant. After parsing: `normalizeTagNames`, and when a suggested tag's `tagKey` matches an existing tag, use the existing spelling.

- [x] **Step 1: Failing test** for the user-message builder (`buildImportMessage(source, instructions, existingTags)`) and for spelling reuse (`matchExistingTags(["ceska", "Nové"], ["Česká"])` -> `["Česká", "Nové"]`).
- [x] **Step 2:** Run, see failures.
- [x] **Step 3:** Implement; `mapImportedToFormValues` sets `tags`; fake API returns `tags: ["Polévka"]`.
- [x] **Step 4:** `npm test`, typecheck.
- [x] **Step 5:** Commit "Suggest tags in the AI import".

### Task 6: Seed data, E2E, docs

**Files:**

- Modify: `scripts/seed-dev-data.mjs`, `scripts/seed-dev-data.test.ts`, `e2e/recipes.spec.ts` (or new `e2e/tags.spec.ts`), `e2e/import.spec.ts` if it asserts the form, `CLAUDE.md`, roadmap

- [x] **Step 1:** Seed: `SampleRecipe.tags: string[]` on most samples (e.g. Asie, Polévka, Rychlovka, Česká, Pečení, Vegetariánské); insert into `tags`/`recipe_tags` with the same key rule (duplicate `tagKey` logic in the `.mjs`, it cannot import TS); `clearRecipes` also deletes all tags. Extend the seed test (tags inserted, cleared by `--clear`).
- [x] **Step 2:** E2E spec: create a recipe with tag "Testovací", see the chip on the home page, tap it -> URL has `?tag=Testovací` and the recipe is listed; detail shows the tag; delete the recipe -> the chip row is gone. Import spec: the imported form shows the "Polévka" tag.
- [x] **Step 3:** `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` (set `E2E_PORT` if 3100 is taken).
- [x] **Step 4:** CLAUDE.md: one line about tags (normalized key, orphan cleanup, URL filter via `replaceState`). Tick "Tags and filters" in the roadmap.
- [x] **Step 5:** Commit "Seed tags, add tag E2E test, tick the roadmap".
