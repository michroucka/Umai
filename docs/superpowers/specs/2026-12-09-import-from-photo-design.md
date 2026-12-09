# Import from a photo – design

## Intent

The owner wants to import recipes from cookbook pages and handwritten recipe cards. One recipe often spans
two or more pages, so several photos go into one import. The result is the same as today's link and text
import: the AI fills the recipe form and the owner reviews it before saving.

## Goals

- A third source "Fotka" in the import switch next to "Odkaz" and "Text".
- Up to 8 photos per import, in the order picked; each can be removed before importing.
- Taking a photo with the camera or picking from the gallery (plain `<input type="file" accept="image/*" multiple>`;
  the phone offers both).
- The same output as the other sources: same schema, prompt rules, tags and form.

## Non-goals

- Using an uploaded photo as the recipe image (pages of text and recipe cards are useless as a dish photo; the
  owner adds a dish photo in the form as today). `imageUrl` from a photo import is always null.
- Cropping, rotating or reordering photos in the app.
- Storing the photos anywhere.

## Anti-goals

- Inventing text the AI cannot read. The prompt says to leave unreadable parts out rather than guess.

## Constraints

- Server action body limit is `bodySizeLimit: "10mb"`; phone photos are 3–8 MB each.
- No new native dependency in the Docker image.

## Approaches

- **A) Resize in the browser, one Claude request (chosen).** Each photo is drawn to a canvas with the longer side
  at most 1600 px and encoded as JPEG (quality ~0.85, ~300 KB). The server action receives base64 strings and
  sends them as image blocks in one message. Fits 8 photos well under 10 MB, small upload over mobile data.
  Downside: the canvas resize cannot be unit-tested in jsdom; E2E covers it.
- B) Upload originals, resize on the server with `sharp`: 2–3 photos hit the 10 MB limit, slow on mobile data,
  adds a native dependency. Rejected.
- C) Anthropic Files API: extra upload and cleanup with no benefit, since nothing is sent twice. Rejected.

## Design

- **Client resize** (`lib/import/resize-photo.ts`): `createImageBitmap(file)` -> canvas -> `toBlob("image/jpeg")`
  -> base64 without the data URL prefix. Runs when "Importovat" is pressed.
- **UI** (`components/recipes/recipe-add-flow.tsx`): `ImportSource` gains `"photo"`; the switch gets a third
  option with `IconCamera` and the sliding indicator becomes a third wide. The photo panel shows a button to add
  photos, a thumbnail grid with a remove button on each and a counter ("3/8"). Picking more photos appends them;
  past 8 the extra ones are dropped with a message. The draft keeps the `File`s, so going back from the form
  shows them again. "Importovat" is enabled with at least one photo. The "Doplňující pokyny" field stays.
- **Tips** (`ImportTips`): a photo variant (sharp, well-lit pages; several pages in order; handwriting works).
- **Server action** `importRecipeFromPhotos(photos: string[], instructions?)` in `lib/actions/import-recipe.ts`:
  checks the device, 1–8 photos, each a base64 JPEG under a size cap; then the same Claude call as `importRecipe`
  with the content `[image, image, ..., text]`. The shared request and result handling move to one helper used by
  both actions. `imageUrl` is forced to null.
- **Prompt**: the system prompt mentions photos of cookbook pages or handwritten recipes, in order, possibly one
  recipe across several photos; ignore other recipes on the page; leave out what cannot be read.
- **Message building** (`lib/import/import-prompt.ts`, plain module, unit-tested): builds the content blocks for
  photos plus the instructions and existing tags text.
- **E2E**: `e2e/fake-anthropic-api.mjs` answers a request with image blocks with the fake recipe; a spec uploads a
  small fixture image, imports, saves and deletes the recipe.

## Left to the builder

- Exact copy of the tips and the error messages, the per-photo size cap, thumbnail layout details.
