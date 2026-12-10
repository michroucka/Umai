# JSON backup – design

## Why

A safety net for the recipes on the NAS: download everything as one JSON file and load it back later. Restoring merges, so it never deletes newer data.

## Goals

- `/settings/backup` (admin only, linked from the "Správa" group in the settings): "Stáhnout zálohu" downloads `umai-zaloha-YYYY-MM-DD.json`; "Obnovit ze zálohy" uploads such a file.
- Content: `{ version: 1, exportedAt, recipes: [...] }`. Each recipe carries all its columns (`name`, `description`, `date`, `prepTime`, `image` file name, `portions`, `favorite`, `sourceUrl`, `needsReview`), its ingredients (in id order), steps (in `stepOrder`), tag names and cooks (`cookedAt`, `note`). No database ids.
- Restore checks the file with Zod and runs in one transaction. A recipe is skipped when one already exists with the same `sourceUrl`, or, when the backup recipe has no `sourceUrl`, with the same name (compared with `tagKey`-style normalization: trimmed, lowercase, no diacritics). Other recipes are inserted with their ingredients, steps, tags (`setRecipeTags`) and cooks. The page reports "Přidáno N, přeskočeno M".

## Non-goals

- Photos: only the file name is stored; the files live in `uploads/` and are backed up with that folder.
- Devices, pairing codes, push subscriptions, timer pushes, share tokens and imports, the shopping list: operational or per-device data.
- Replace-all restore, scheduled backups.

## Anti-goals

- A restore that deletes or overwrites existing recipes.
- A partially applied restore (any invalid file or error -> nothing changes).

## Approaches

1. **JSON export + merging restore (chosen):** readable, survives schema changes via `version`, merge is safe.
2. Copy of the SQLite file: exact, but cannot merge and is tied to the schema.
3. Replace-all restore from JSON: exact 1:1, but one wrong click loses newer recipes.

## How (decided)

- Export: a route handler `GET /settings/backup/download` that calls `requireAdmin()` and returns the JSON with `Content-Disposition: attachment`. Restore: a server action taking the file from `FormData` (server actions accept 10 MB).
- Pure building/parsing in `lib/backup/` (testable), the action in `lib/actions/`.

## Left to the builder

- Exact Zod limits (string lengths, array sizes) – generous, the file is ours.
- Page copy beyond the two buttons and the result line.
