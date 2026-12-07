# Cook Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After a cook, an optional "Poznámka na příště" is saved with that cook and shown (and deletable) in the recipe detail.

**Architecture:** A nullable `note` column on `cooks`. `recordCook` returns the cook id; the done screen saves the note to that row with `saveCookNote`. Recipe details load the notes; the heading lists them with a delete button calling `deleteCookNote` (sets `note` to NULL, the cook stays).

**Tech Stack:** Next.js 16 server actions, Drizzle + SQLite (`npx drizzle-kit generate`), React 19, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-cook-notes-design.md`

## Global Constraints

- Copy: field label "Poznámka na příště", placeholder "Co příště udělat jinak?", button "Uložit poznámku", success "Poznámka uložena", list heading "Poznámky na příště", delete button accessible name "Smazat poznámku".
- Notes are trimmed; blank is rejected; max 1000 characters (`COOK_NOTE_MAX_LENGTH = 1000`).
- Server actions call `requireDevice()` and `revalidatePath(`/recipes/${recipeId}`)`. Files with `"use server"` export only async actions; helpers live in `lib/recipes/cooks.ts`.
- Dates use the Prague calendar date (`Europe/Prague`), format `d. M. yyyy` (e.g. "7. 12. 2026").
- No em dashes; arrows as `->`. Code self-documenting, comments only for the why.

## Review Focus

- A note with only spaces or newlines -> button disabled, server rejects it too (Task 1, Task 3 tests).
- A note longer than 1000 characters -> textarea `maxLength`, server rejects (Task 1 test).
- `recordCook` fails or has not returned yet -> no crash; the save button stays disabled (Task 3 test).
- `saveCookNote` with an id that does not exist -> throws, nothing written; the form shows an error (Task 2 and Task 3 tests).
- A multi-line note -> line breaks are kept in the detail (`whitespace-pre-line`, Task 4 test).

---

### Task 1: Data layer

**Files:**

- Modify: `db/schema.ts` (`cooks`: add `note: text("note")`)
- Create: `drizzle/0008_*.sql` via `npx drizzle-kit generate`
- Modify: `lib/recipes/cooks.ts`, `lib/recipes/cooks.test.ts`

**Interfaces:**

- Produces:
  - `insertCook(recipeId: number, cookedAt?: Date): number` (returns the new id)
  - `COOK_NOTE_MAX_LENGTH = 1000`
  - `normalizeCookNote(note: string): string` (trimmed; throws `Error` when blank or longer than the max)
  - `setCookNote(cookId: number, note: string | null): { recipeId: number } | null` (null when the cook does not exist)
  - `type CookNote = { cookId: number; cookedAt: string; note: string }`
  - `listCookNotes(recipeId: number): Promise<CookNote[]>` (non-NULL notes of that recipe, `cooked_at` desc)

- [ ] **Step 1: Write failing tests** in `cooks.test.ts`: `insertCook` returns the id of the inserted row; `normalizeCookNote("  méně soli \n")` is `"méně soli"`, throws for `"   \n"` and for `"a".repeat(1001)`, accepts `"a".repeat(1000)`; `setCookNote` stores the note and returns `{ recipeId }`, returns `null` for an unknown id, `setCookNote(id, null)` clears the note but the cook row stays (`getLastCookedAt` still returns it); `listCookNotes` returns only cooks with notes of that recipe, newest first.
- [ ] **Step 2: Run** `npx vitest run lib/recipes/cooks.test.ts` -> FAIL.
- [ ] **Step 3: Implement** the schema column, generate the migration, implement the helpers (use `.returning({ id })` / `.get()` and `.run()` like the existing code).
- [ ] **Step 4: Run** `npx vitest run lib/recipes/cooks.test.ts` -> PASS; `npm run typecheck` -> clean.
- [ ] **Step 5: Commit** "Store a note with each cook".

### Task 2: Server actions and recipe details

**Files:**

- Modify: `lib/actions/record-cook.ts`
- Create: `lib/actions/cook-notes.ts`, `lib/actions/cook-notes.test.ts`
- Modify: `lib/actions/get-recipe-details.ts`, `lib/actions/get-recipe-details.test.ts`, `lib/types.ts`
- Modify: test fixtures that build `RecipeWithDetails` (add `cookNotes: []`)

**Interfaces:**

- Consumes: Task 1 helpers.
- Produces:
  - `recordCook(recipeId: number): Promise<number>` (cook id)
  - `saveCookNote(cookId: number, note: string): Promise<void>` (throws on blank, too long or unknown cook)
  - `deleteCookNote(cookId: number): Promise<void>` (unknown cook -> no-op)
  - `RecipeWithDetails.cookNotes: CookNote[]`

- [ ] **Step 1: Write failing tests** in `cook-notes.test.ts` (mock `next/headers`, `next/navigation`, `next/cache` like `delete-recipe.test.ts`, paired device cookie): `saveCookNote` saves the trimmed note and revalidates `/recipes/{id}`; rejects blank and unknown ids without writing; `deleteCookNote` clears the note, keeps the cook; both redirect without a device. In `get-recipe-details.test.ts`: details include `cookNotes` newest first.
- [ ] **Step 2: Run** `npx vitest run lib/actions` -> FAIL.
- [ ] **Step 3: Implement** the actions and the details field; `recordCook` returns the id from `insertCook`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` -> PASS.
- [ ] **Step 5: Commit** "Save and delete cook notes".

### Task 3: Note form on the done screen

**Files:**

- Modify: `components/recipes/cook-done.tsx`, `components/recipes/cook-mode.tsx`
- Create: `components/recipes/cook-done.test.tsx`
- Modify: `components/recipes/cook-mode.test.tsx` (if it mocks `recordCook`, make it resolve to an id)

**Interfaces:**

- Consumes: `recordCook` (returns id), `saveCookNote`, `COOK_NOTE_MAX_LENGTH`.
- Produces: `CookDone({ cookId }: { cookId: number | null })`.

- [ ] **Step 1: Write failing tests** in `cook-done.test.tsx` (mock `@/lib/actions/cook-notes`): the textarea is labelled "Poznámka na příště" with `maxLength` 1000; "Uložit poznámku" is disabled while the text is blank (also only spaces) and while `cookId` is null; saving calls `saveCookNote(cookId, text)` and then shows "Poznámka uložena" without the form; a rejected save shows an error text ("Poznámku se nepodařilo uložit") and keeps the text.
- [ ] **Step 2: Run** `npx vitest run components/recipes/cook-done.test.tsx` -> FAIL.
- [ ] **Step 3: Implement.** Cook mode keeps `cookId` in state, set from `recordCook(...).then(setCookId)`, failures still swallowed; passes it to `CookDone`. Use `useTransition` for the pending state ("Ukládám…"). Style like the existing form fields (`components/ui`), below the heading, `max-w` matching the done screen.
- [ ] **Step 4: Run** `npm test` -> PASS.
- [ ] **Step 5: Commit** "Write a note on the done screen".

### Task 4: Notes in the recipe detail

**Files:**

- Create: `components/recipes/cook-notes.tsx`, `components/recipes/cook-notes.test.tsx`
- Modify: `components/recipes/recipe-heading.tsx` (render below "Naposledy vařeno")
- Modify: `lib/recipes/last-cooked.ts`, `lib/recipes/last-cooked.test.ts`

**Interfaces:**

- Consumes: `CookNote`, `deleteCookNote`.
- Produces: `formatPragueDate(isoDate: string): string` (e.g. `"2026-12-06T23:30:00.000Z"` -> `"7. 12. 2026"`), `CookNotes({ notes }: { notes: CookNote[] })`.

- [ ] **Step 1: Write failing tests:** `formatPragueDate` uses the Prague date (the example above); `CookNotes` renders nothing for `[]`; renders a section headed "Poznámky na příště" with each note's date and text in the given order; a note with `"a\nb"` keeps the line break (element has `whitespace-pre-line`); clicking "Smazat poznámku" calls `deleteCookNote(cookId)` and hides the note at once (`useOptimistic`).
- [ ] **Step 2: Run** the two test files -> FAIL.
- [ ] **Step 3: Implement** in the detail style (`text-rice-dim` date, small icon button `IconTrash` from Tabler, accessible name "Smazat poznámku").
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run typecheck` -> PASS.
- [ ] **Step 5: Commit** "Show cook notes in the recipe detail".

### Task 5: End to end, seed and docs

**Files:**

- Modify: `e2e/favorites.spec.ts` (the cook flow) or create `e2e/cook-notes.spec.ts`
- Modify: `scripts/seed*` (one recipe with a cook and a note), `CLAUDE.md` ("Favorites and cooks" section), `docs/superpowers/plans/2026-11-21-umai-roadmap.md` (journal item -> cook notes, checked)

- [ ] **Step 1:** E2E: create a recipe, cook it to "Dobrou chuť!", type "Příště méně soli", "Uložit poznámku", see "Poznámka uložena", "Zpět na recept", see the note under "Poznámky na příště", delete it, it is gone and "Naposledy vařeno dnes" stays; delete the recipe at the end.
- [ ] **Step 2: Run** `npm run test:e2e` -> PASS (use `E2E_PORT` if 3100 is taken).
- [ ] **Step 3:** Seed and docs; `npm run format`, `npm run format:check`, `npm run build`.
- [ ] **Step 4: Commit** "Test, seed and document cook notes".
