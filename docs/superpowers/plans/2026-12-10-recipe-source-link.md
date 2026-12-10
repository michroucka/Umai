# Recipe Source Link Implementation Plan

**Goal:** Keep the link a recipe was imported from and show it in the detail as a chip that opens the source.

**Architecture:** `parseUrl` moves to a node-free module so client code can classify links. A pure helper in `lib/recipes/source-link.ts` turns a form field into a stored `sourceUrl` (normalized like the share path, so dedupe and backup restore keep matching) and describes a stored URL for the chip. The URL import returns the normalized link next to the recipe; the add flow passes it to the form, which sends it as a hidden field on create and as an editable field on edit.

## Global Constraints

- Stored value: `normalizeSourceUrl` of an http(s) URL, at most 2048 characters, otherwise null. Empty field -> null, never `""`.
- Only the link source of the import sets it; text, photo and "Ručně" leave it empty.
- Chip labels: Instagram, YouTube, TikTok, Facebook (from `classifySharedUrl`), else the host without `www.`/`m.`. Anything `parseUrl` rejects (old or restored data) shows no chip.
- The chip is an `<a target="_blank" rel="noopener noreferrer">`.
- UI copy in Czech; code, comments and commits in English. No em dash.

### Task 1: Pure URL helpers

- [ ] Move `parseUrl` to `lib/import/parse-url.ts` (no node imports); update importers.
- [ ] `lib/recipes/source-link.ts`: `parseSourceUrlField(value)` and `describeSourceLink(url)` with tests.

### Task 2: Save the link

- [ ] `createRecipe` and `updateRecipe` read the `sourceUrl` field through `parseSourceUrlField`; tests.
- [ ] `importRecipe` returns `sourceUrl` on success for a link import (`ImportResult`).

### Task 3: Form and add flow

- [ ] `RecipeAddFlow` keeps the imported link with the imported recipe; manual and other sources clear it.
- [ ] `RecipeForm`: hidden on create, "Odkaz na zdroj" field on edit (empty clears it, invalid -> "Zadej celý odkaz začínající https://"); tests.

### Task 4: Detail chip

- [ ] `RecipeHeading` shows the chip with the brand icon or `IconWorld`; tests.

### Task 5: E2E and docs

- [ ] `e2e/share.spec.ts`: the shared TikTok shows the chip, then edit clears the link.
- [ ] CLAUDE.md section, roadmap ticked.
