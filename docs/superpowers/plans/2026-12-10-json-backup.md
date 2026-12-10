# JSON Backup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Download all recipes as one JSON file on `/settings/backup` and restore such a file by merging.

**Architecture:** Pure helpers in `lib/backup/` build the backup from the database, validate a file with Zod and merge it in one transaction. A route handler serves the download; a server action takes the uploaded file. A small client component on the settings page shows the result.

**Tech Stack:** Next.js 16 App Router (read `node_modules/next/dist/docs/` for route handlers and server actions), Drizzle ORM on SQLite (sync `better-sqlite3` transactions: `db.transaction((tx) => { ... .run()/.get()/.all() })`), Zod 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-json-backup-design.md`

## Global Constraints

- Admin only: page, download and restore call `requireAdmin()` (`lib/auth/session.ts`).
- Format: `{ version: 1, exportedAt: string (ISO), recipes: BackupRecipe[] }`, no database ids anywhere.
- File name: `umai-zaloha-YYYY-MM-DD.json` (date in `Europe/Prague`).
- Restore never updates or deletes existing rows; any error -> nothing changes.
- Skip rule: same `sourceUrl` when the backup recipe has one; otherwise same `tagKey(name)` (`lib/recipes/tag-names.ts`) as an existing recipe.
- UI copy in Czech; code, comments and commits in English. No em dash anywhere.
- Photos: only the `image` file name is kept; no file copying.

## Review Focus

- A file that is not JSON, or JSON of another shape / `version: 2` -> Czech error "Soubor není záloha Umai.", nothing written.
- Restoring the same backup twice -> second run adds 0 and skips all.
- Two recipes with the same name inside one backup (no `sourceUrl`) -> the first is added, the second skipped (dedup also against recipes added earlier in the same restore).
- A backup recipe with a `sourceUrl` that differs from an existing same-name recipe -> added (sourceUrl decides when present).
- Tags restored with `setRecipeTags`, so an existing tag with a different case/diacritics is reused, not duplicated.

---

### Task 1: Build and parse the backup

**Files:**

- Create: `lib/backup/backup-format.ts` (Zod schema + types)
- Create: `lib/backup/export-backup.ts`
- Test: `lib/backup/export-backup.test.ts`, `lib/backup/backup-format.test.ts`

**Interfaces:**

- Produces:
  - `backupSchema` (Zod) and `type Backup = z.infer<typeof backupSchema>`, `type BackupRecipe = Backup["recipes"][number]`. `BackupRecipe` = `{ name: string; description: string | null; date: string | null; prepTime: number | null; image: string | null; portions: number; favorite: boolean; sourceUrl: string | null; needsReview: boolean; ingredients: { name: string; note: string | null; amount: number | null; amountMax: number | null; unit: string }[]; steps: { content: string }[]; tags: string[]; cooks: { cookedAt: string; note: string | null }[] }`. `version: z.literal(1)`.
  - `parseBackup(text: string): Backup | null` – null for invalid JSON or schema mismatch.
  - `async function buildBackup(now?: Date): Promise<Backup>` – recipes ordered by id, ingredients by id, steps by `stepOrder`, cooks by `cookedAt`, tags by name.
  - `backupFileName(now: Date): string`.

- [x] **Step 1: Failing tests** – `buildBackup` on a DB with one recipe (2 ingredients incl. a range, 2 steps inserted out of order, 2 tags, 1 cook with a note, `favorite: true`, `sourceUrl`) returns exactly that structure, with no `id`/`recipeId` keys (`expect(JSON.stringify(backup)).not.toMatch(/"id"|recipeId/)`); `parseBackup(JSON.stringify(buildBackupResult))` deep-equals it; `parseBackup("nope")`, `parseBackup('{"version":2,"recipes":[]}')` and a recipe missing `name` return null; `backupFileName(new Date("2026-12-10T23:30:00Z"))` is `"umai-zaloha-2026-12-11.json"`.
- [x] **Step 2:** Run `npx vitest run lib/backup` -> FAIL.
- [x] **Step 3:** Implement. Clean DB rows between tests the way the other DB tests do (see `lib/actions/*.test.ts`).
- [x] **Step 4:** Run `npx vitest run lib/backup` -> PASS; `npm run typecheck`.
- [x] **Step 5:** Commit "Build and parse the JSON backup".

### Task 2: Merge a backup into the database

**Files:**

- Create: `lib/backup/restore-backup.ts`
- Create: `lib/actions/backup.ts` (`"use server"`)
- Test: `lib/backup/restore-backup.test.ts`, `lib/actions/backup.test.ts`

**Interfaces:**

- Consumes: `Backup`, `parseBackup` from Task 1; `setRecipeTags`, `tagKey`.
- Produces:
  - `restoreBackup(backup: Backup): { added: number; skipped: number }` – sync, one `db.transaction`.
  - `type RestoreBackupState = { status: "idle" } | { status: "done"; added: number; skipped: number } | { status: "error"; message: string }`.
  - `async function restoreBackupAction(previous: RestoreBackupState, formData: FormData): Promise<RestoreBackupState>` – reads `formData.get("file")` (File), `requireAdmin()`, `parseBackup`; errors: no file -> "Vyber soubor se zálohou.", invalid -> "Soubor není záloha Umai."; on success `revalidatePath("/")`.

- [x] **Step 1: Failing tests** – restore into an empty DB recreates recipe, ingredients (order kept), steps (`stepOrder` 0..n), tags, cooks with notes, `favorite`, `needsReview`; restoring the same backup again gives `{ added: 0, skipped: 1 }`; Review Focus cases 3, 4, 5; an error thrown mid-transaction (mock `@/lib/recipes/tags` partially so `setRecipeTags` throws on its second call) leaves the recipe count unchanged. Action tests: non-admin device -> redirect (mock like `toggle-favorite.test.ts`), missing file and invalid file give the two messages, a valid file gives `done` with counts.
- [x] **Step 2:** Run `npx vitest run lib/backup lib/actions/backup.test.ts` -> FAIL.
- [x] **Step 3:** Implement. Precompute a set of existing `sourceUrl`s and a set of `tagKey(name)` of all existing recipes; add to both as recipes are inserted.
- [x] **Step 4:** Tests PASS; `npm run typecheck`.
- [x] **Step 5:** Commit "Restore a JSON backup by merging".

### Task 3: Backup page, download route, E2E

**Files:**

- Create: `app/(app)/settings/backup/page.tsx` (server, `requireAdmin()`, same header as `app/(app)/settings/share/page.tsx`, title "Záloha")
- Create: `app/(app)/settings/backup/download/route.ts` (`GET`, `requireAdmin()`, JSON body `JSON.stringify(backup, null, 2)`, `Content-Type: application/json; charset=utf-8`, `Content-Disposition: attachment; filename="<backupFileName>"`, `Cache-Control: no-store`)
- Create: `components/settings/backup-settings.tsx` (client: a `SettingsGroup` "Záloha" with a download link row "Stáhnout zálohu" (`<a href download>`), and a form with a file input `accept="application/json,.json"` + "Obnovit ze zálohy" button using `useActionState(restoreBackupAction, { status: "idle" })`; result line "Přidáno N, přeskočeno M." or the error)
- Modify: `app/(app)/settings/share/page.tsx` and `app/(app)/settings/devices/page.tsx` "Správa" group (if present) – add a row linking `/settings/backup` with `IconDatabaseExport`
- Test: `e2e/backup.spec.ts`; route test `app/(app)/settings/backup/download/route.test.ts` (non-admin redirected, admin gets attachment header and parseable body)
- Modify: `CLAUDE.md` – a short "Backup" section; roadmap: tick "JSON backup".

- [x] **Step 1:** Route test failing -> implement -> PASS.
- [x] **Step 2:** Page + component; `npm run lint && npm run typecheck`.
- [x] **Step 3:** E2E: as admin, create a recipe through the UI, download the backup (`page.waitForEvent("download")`), check the file name and that it contains the recipe; delete the recipe; upload the file -> "Přidáno 1, přeskočeno 0."; recipe is back on home; upload again -> "Přidáno 0, přeskočeno 1."; delete the recipe at the end. Run `npm run test:e2e -- backup` (use `E2E_PORT` if 3100 is busy).
- [x] **Step 4:** `npm run format && npm test && npm run build`.
- [x] **Step 5:** Commit "Add the backup page".
