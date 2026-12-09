# Import from a Photo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Import a recipe from 1–8 photos of cookbook pages or handwritten cards through the existing AI import.

**Architecture:** The browser resizes each photo to a 1600 px JPEG and sends base64 strings to a new server action
`importRecipeFromPhotos`, which sends them as image blocks in one Claude request that shares the schema, prompt and
result handling with `importRecipe`.

**Tech Stack:** Next.js 16 server actions, React 19, `@anthropic-ai/sdk` (`client.beta.messages.parse` with
`betaZodOutputFormat`), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-import-from-photo-design.md`

## Global Constraints

- At most 8 photos per import (`MAX_IMPORT_PHOTOS = 8`), at least 1.
- Resize: longer side at most 1600 px (`PHOTO_MAX_SIDE = 1600`), JPEG quality 0.85; never upscale.
- Server accepts each photo as a base64 JPEG string without a data URL prefix, at most 2 000 000 base64
  characters each (`MAX_PHOTO_BASE64_LENGTH`); 8 × 2 MB stays under `bodySizeLimit: "10mb"`. (Ruled during execution: the cap is 1 000 000 and the max side 1568 px, see `lib/import/import-prompt.ts` and `lib/import/resize-photo.ts`.)
- `imageUrl` of a photo import is always null.
- UI copy in Czech; code, comments, commits in English. No em dash anywhere; arrows as `->`.
- Files with `"use server"` export only async actions: helpers go in plain modules.

## Review Focus

- Picking more photos than allowed: the first ones up to 8 are kept, the rest dropped with the message
  "Najednou jde nahrát nejvýš 8 fotek." (Task 2 test).
- Picking the same photo set again after removing one: the file input value is reset so `change` fires again
  (Task 2: reset `input.value = ""` after each pick, as `recipe-image-field.tsx` does).
- A photo the browser cannot decode (e.g. HEIC on desktop Chrome): `resizePhoto` rejects; the UI shows
  "Fotku se nepodařilo načíst. Zkus ji vyfotit znovu." instead of crashing (Task 2 test with mocked rejection).
- Back from the form to the import view keeps the picked photos and their order (Task 2 test).
- A forged request with 9 photos, an empty list or an oversized string is refused by the server before calling
  Claude (Task 1 tests on `validateImportPhotos`).

---

### Task 1: Server side – photo message, validation and action

**Files:**

- Modify: `lib/import/import-prompt.ts`, `lib/import/import-prompt.test.ts`
- Modify: `lib/actions/import-recipe.ts`

**Interfaces:**

- Produces (`lib/import/import-prompt.ts`):
  - `export const MAX_IMPORT_PHOTOS = 8`
  - `export const MAX_PHOTO_BASE64_LENGTH = 2_000_000`
  - `export function validateImportPhotos(photos: unknown): string | null` – error message or null when valid
  - `export function buildPhotoImportContent(photos: string[], instructions: string | undefined, existingTags: string[]): Array<{ type: "image"; source: { type: "base64"; media_type: "image/jpeg"; data: string } } | { type: "text"; text: string }>`
- Produces (`lib/actions/import-recipe.ts`):
  - `export async function importRecipeFromPhotos(photos: string[], instructions?: string): Promise<ImportResult>`

- [ ] **Step 1: Write failing tests in `lib/import/import-prompt.test.ts`**

```ts
describe("buildPhotoImportContent", () => {
  it("puts the photos in order before the text", () => {
    expect(buildPhotoImportContent(["AAA", "BBB"], "bez cibule", ["Polévka"])).toEqual([
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAA" } },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "BBB" } },
      {
        type: "text",
        text: "Fotky receptu (2) v pořadí stránek.\n\nDoplňující pokyny uživatele:\nbez cibule\n\nExistující štítky: Polévka",
      },
    ]);
  });
});

describe("validateImportPhotos", () => {
  it("accepts 1 to 8 base64 strings", () => {
    expect(validateImportPhotos(["QUJD"])).toBeNull();
    expect(validateImportPhotos(Array(8).fill("QUJD"))).toBeNull();
  });
  it("refuses an empty list", () => {
    expect(validateImportPhotos([])).toBe("Přidej aspoň jednu fotku.");
  });
  it("refuses more than 8 photos", () => {
    expect(validateImportPhotos(Array(9).fill("QUJD"))).toBe("Najednou jde nahrát nejvýš 8 fotek.");
  });
  it("refuses non-strings, non-base64 and oversized photos", () => {
    const invalid = "Fotku se nepodařilo zpracovat.";
    expect(validateImportPhotos("QUJD")).toBe(invalid);
    expect(validateImportPhotos([42])).toBe(invalid);
    expect(validateImportPhotos(["data:image/jpeg;base64,QUJD"])).toBe(invalid);
    expect(validateImportPhotos(["A".repeat(MAX_PHOTO_BASE64_LENGTH + 1)])).toBe(invalid);
  });
});
```

- [ ] **Step 2: Run `npx vitest run lib/import/import-prompt.test.ts`** – expected FAIL (not exported).

- [ ] **Step 3: Implement both helpers.** The text block reuses `buildImportMessage` with the source
      `Fotky receptu (${photos.length}) v pořadí stránek.`. Base64 check: `/^[A-Za-z0-9+/]+={0,2}$/`.

- [ ] **Step 4: Run the test again** – expected PASS.

- [ ] **Step 5: Refactor `lib/actions/import-recipe.ts`.** Move the Claude call and result handling from
      `importRecipe` into a private `async function requestImportedRecipe(content: string | Anthropic.Beta.BetaContentBlockParam[], existingTags: string[]): Promise<ImportResult>`
      (not exported). `importRecipe` keeps its behavior. Add `importRecipeFromPhotos`: `requireDevice()`, the
      `ANTHROPIC_API_KEY` check, `validateImportPhotos`, `listTagNames()`, then `requestImportedRecipe` with
      `buildPhotoImportContent`, and set `imageUrl: null` on success.
      Extend `SYSTEM_PROMPT`: the second paragraph also lists "nebo jako fotky stránek kuchařky či ručně psaného receptu",
      and add a rule: "- U fotek: recept může pokračovat přes víc fotek v daném pořadí; jiné recepty na stejné stránce
      vynech. Co nejde přečíst, vynech nebo dej null – nehádej. imageUrl je u fotek vždy null."
      Error message for `max_tokens` stays.

- [ ] **Step 6: Run `npm run typecheck && npx vitest run lib/import`** – expected PASS.

- [ ] **Step 7: Commit** `git commit -m "Add a server action that imports a recipe from photos"`

### Task 2: Client – resize and the "Fotka" source

**Files:**

- Create: `lib/import/resize-photo.ts`
- Modify: `components/recipes/recipe-add-flow.tsx`, `components/recipes/recipe-add-flow.test.tsx`
- Modify: `components/recipes/recipe-form-tips.tsx` (`ImportTips` source type gets `"photo"`)

**Interfaces:**

- Consumes: `importRecipeFromPhotos`, `MAX_IMPORT_PHOTOS` from Task 1.
- Produces: `export async function resizePhoto(file: File): Promise<string>` – base64 JPEG without prefix;
  uses `createImageBitmap`, `OffscreenCanvas` is not required (use a `document.createElement("canvas")` and
  `canvas.toBlob(..., "image/jpeg", 0.85)`, then `FileReader.readAsDataURL` and strip the prefix). No unit test
  (jsdom has no canvas); covered by E2E in Task 3.

- [ ] **Step 1: Write failing component tests in `recipe-add-flow.test.tsx`.** Mock
      `@/lib/import/resize-photo` (`resizePhoto: vi.fn(async (file) => \`b64-${file.name}\`)`) and add
`importRecipeFromPhotos: vi.fn()`to the import-recipe mock.`URL.createObjectURL`is missing in jsdom: stub it.
Tests (pick files with`userEvent.upload(screen.getByLabelText("Přidat fotky"), files)`):
  - "imports the picked photos in order with the instructions": switch to "Fotka", upload `a.jpg`, `b.jpg`, fill
    instructions "bez cibule", click "Importovat" -> `importRecipeFromPhotos` called with
    `(["b64-a.jpg", "b64-b.jpg"], "bez cibule")` and the form opens with the imported name.
  - "removes a photo": upload two, click "Odebrat fotku 1" -> counter shows "1/8" and the import sends only
    `["b64-b.jpg"]`.
  - "keeps only 8 photos": upload 9 -> counter "8/8" and text "Najednou jde nahrát nejvýš 8 fotek." visible.
  - "Importovat is disabled without photos" in the photo source.
  - "shows an error when a photo cannot be read": `resizePhoto` rejects once -> text
    "Fotku se nepodařilo načíst. Zkus ji vyfotit znovu." and `importRecipeFromPhotos` not called.
  - "keeps the photos after going back from the form": import, then `window.history.back()` (as existing tests do
    for the text draft) -> counter still "2/8".

- [ ] **Step 2: Run `npx vitest run components/recipes/recipe-add-flow.test.tsx`** – expected FAIL.

- [ ] **Step 3: Implement.**
  - `ImportSource = "link" | "text" | "photo"`; `ImportDraft` gains `photos: File[]`.
  - `sourceOptions` gets `{ value: "photo", label: "Fotka", Icon: IconCamera }`; the indicator width becomes
    `w-[calc((100%-6px)/3)]` and translates by the option index (`translate-x-full` / `translate-x-[200%]`).
  - Photo panel: a label "Fotky receptu", a `<input type="file" accept="image/*" multiple aria-label="Přidat fotky">`
    triggered by a slate button "Přidat fotky" (`IconPhotoPlus`), a 4-column grid of square thumbnails
    (`URL.createObjectURL`, revoked on removal and unmount) with a small remove button
    `aria-label="Odebrat fotku {n}"`, and the counter `{count}/8`. Hide the add button at 8.
  - `handleImport` for the photo source: `Promise.all(photos.map(resizePhoto))` inside the transition; a rejection
    sets the read error; then `importRecipeFromPhotos(resized, instructions)`.
  - Submit enabled when the photo source has at least one photo.
  - `ImportTips` photo variant: "Jak fotit" (whole page, sharp, good light, no shadow of the phone; one recipe per
    import, stránky v pořadí) and "Ručně psané recepty" (AI přečte i rukopis; co nepřečte, vynechá – zkontroluj
    množství ve formuláři).

- [ ] **Step 4: Run the component tests, `npm run lint` and `npm run typecheck`** – expected PASS.

- [ ] **Step 5: Commit** `git commit -m "Add the photo source to the recipe import"`

### Task 3: E2E and docs

**Files:**

- Modify: `e2e/fake-anthropic-api.mjs`, `e2e/import.spec.ts`
- Modify: `CLAUDE.md` (new "Import from a photo" note), `docs/superpowers/plans/2026-11-21-umai-roadmap.md`
  (tick "Import from a photo")

- [ ] **Step 1: Fake API.** Requests whose first message content has an `image` block are answered with
      `FAKE_RECIPE` (already the default); only update the header comment to say image requests are accepted. Make
      `buildUpgradeAnswer`-style text joining skip image blocks if touched.

- [ ] **Step 2: Add the E2E test** "import a recipe from photos" in `e2e/import.spec.ts`: pair, open
      `/recipes/new`, click "Fotka", `setInputFiles` on the label "Přidat fotky" with two in-memory PNG files
      (a valid 2×2 PNG buffer), click "Importovat", expect the name "Guacamole", then read `/last-request` and expect
      two `image` blocks with `media_type: "image/jpeg"`. Save, open the recipe and delete it with `deleteOpenRecipe`.

- [ ] **Step 3: Run `npm run test:e2e -- import`** (use `E2E_PORT` when 3100 is taken) – expected PASS.

- [ ] **Step 4: Docs.** CLAUDE.md: photos are resized in the browser (`lib/import/resize-photo.ts`, 1600 px JPEG),
      sent to `importRecipeFromPhotos` (max 8, checked by `validateImportPhotos`), one Claude request, `imageUrl` null;
      the fake API accepts image requests. Tick the roadmap item.

- [ ] **Step 5: Run `npm run format && npm run lint && npm run typecheck && npm test`** – expected PASS.

- [ ] **Step 6: Commit** `git commit -m "Test and document the photo import"`
