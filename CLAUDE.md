@AGENTS.md

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack versions

- Next.js 16, React 19 (App Router, no `src/` directory — `app/` is at the project root)
- Tailwind CSS v4
- TypeScript, ESLint

## Commands

- `npm run dev` – dev server (listens on 0.0.0.0)
- `npm run format` (Prettier, `npm run format:check` in CI) / `npm run lint` / `npm run typecheck` / `npm test` (Vitest, `npm run test:watch` for watch mode, `npm run test:coverage` for a coverage report) / `npm run build`
- `npm run test:e2e` – Playwright tests in `e2e/` (phone viewport): pairing, recipe create/edit/delete, import. Locally it builds the app first; it runs `next start` on port 3100 (`E2E_PORT` overrides it when another dev server has 3100) with an empty database in the OS temp folder and creates pairing codes with `scripts/create-pairing-code.mjs`. The import talks to `e2e/fake-anthropic-api.mjs` (port 3190) through `ANTHROPIC_BASE_URL`. All specs share one database and one worker, so every spec deletes the recipes it creates (`smoke.spec.ts` expects an empty list).
- Pages that read data call `requireDevice()` themselves: the proxy only checks that the cookie exists, so a revoked device still has one.
- CI (`.github/workflows/ci.yml`) runs all of them on PRs. Every push to `main` runs `deploy.yml`, which calls CI and deploys to the NAS only when it passes. Changes go through branches and PRs.
- `npm run pairing-code -- --admin` creates a one-time pairing code (on the NAS: `docker compose exec umai node scripts/create-pairing-code.mjs --admin`).
- `npm run seed` fills the local dev database with sample recipes (`-- --reset` deletes all recipes first, `-- --clear` only deletes them; devices stay). Dev only, not copied into the production image.
- Tests live next to the code as `*.test.ts`. Files with `"use server"` may export only async server actions, so keep testable helpers in plain modules (e.g. `lib/import/recipe-source.ts`).

## Project overview

Umai is a personal recipe-keeping web app that runs on the owner's home server (NAS) in Docker and is used mostly from a phone; family devices get in by pairing (no accounts). Stack: Next.js + React, SQLite through Drizzle ORM. It stores recipes with ingredients, steps and photos, scales amounts to the chosen portions, imports recipes with Claude and has a cook mode with timers, a shopping list and backups; the sections below describe each part.

## Look

- The page is nori green and most pages put their content on a cream sheet (`PageSheet`, `components/layout/page-sheet.tsx`), which has to be a direct flex child of `PageTransition` or `PageSkeleton`. Its utility `surface-sheet` (`app/globals.css`) redefines the colour variables inside it, so components use only the semantic classes (`bg-background`, `bg-field`, `text-foreground`, `text-leaf`, `bg-secondary`, `text-destructive`) and fit both surfaces. Never put a `bg-*` class next to `surface-sheet` on one element. Dialogs, popovers and menus are sheets too.
- Yellow (`yuzu`) means "now" or the main action: the main button, the current step, a running timer, a done item. No shadows, gradients, blur, hairlines or uppercase labels.
- `font-display` is Corben Bold, the typeface closest to the logo: page titles, recipe names, amounts, step numbers, clocks and main buttons (`Button size="main"`). Everything else is Gabarito. Corben is wide, so recipe names shrink to their longest word (`longestWordWidth`). The printout keeps DM Sans.
- In `cn()` put `leading-*` after the font size: tailwind-merge drops a line height that a font size follows.
- The logo's chopsticks (`components/brand/chopsticks.tsx`) carry meaning: `DoneStrike` crosses out prepared ingredients and bought items (its parent needs `isolate`), and `CookProgress` shows one chopstick per step, yellow up to the current one.
- A recipe without a photo shows the logo's bowl: `UmaiBowl` on the green in the detail, on a background tinted by the recipe id on cards (`RecipePhoto`).
- The detail, the recipe forms and the add form have an action bar at the bottom of the sheet (`actionBarClass` in `recipe-cook-bar.tsx`). On phones it replaces the tab bar (`usePageHasActionBar`) and the timer dock sits above it.

## Loading skeletons

- Every page in `app/(app)` reads data at request time, and Next.js prefetches such a route only up to its `loading.tsx`. Without one a tap waits for the whole server response before anything moves, so every page has its own `loading.tsx` with a skeleton (`PageSkeleton` in `components/layout/page-skeleton.tsx` wraps it in `PageTransition`, so it slides in like the page; `Skeleton` in `components/ui/skeleton.tsx`).
- A `loading.tsx` also covers every route below its folder, so the home page lives in the route group `(home)`, the settings hub in `settings/(hub)` and the recipe detail in `recipes/[id]/(detail)`; otherwise the home skeleton would show for every page and the detail skeleton for edit and upgrade.
- Static parts (home header, page titles, settings and recipe subpage headers) are shared components, so the skeleton and the page match. The detail skeleton (`RecipeDetailSkeleton`) shows the tapped card's photo (`startPhotoMorph(id, image)`), so the photo morph has its target before the recipe arrives.

## Settings

- The settings button (home header, sidebar) opens the hub `/settings` (`app/(app)/settings/(hub)`): the notifications row (`NotificationsSetting`, state from `usePushNotifications`, which `EnablePushButton` shares) and links to the subpages `/settings/share`, and for admins `/settings/devices` and `/settings/backup`. Subpages link back to `/settings` at every width; the hub's back link to `/` is phone only.
- `/settings/devices` shows a new pairing code in a yellow block on the page (`PairingCodeForm`). While the code is valid the page refreshes every 5 s, so the new device appears by itself and the used code goes away.
- On an iPhone (user agent, `isIPhone`) the hub shows `ShakeToUndoTip`: how to turn off iOS "Shake to Undo". Safari keeps typing history for the whole document and client-side navigation never reloads it, so shaking the phone while cooking offered to undo text typed earlier (issue #17); a page cannot clear that history.

## Recipe photos

- `storeImage` in `lib/recipes/recipe-utils.ts` saves every uploaded or downloaded photo to `uploads/` (`UPLOADS_DIR`, mounted as `./uploads:/app/uploads`) through `shrinkImage` (`lib/recipes/shrink-image.ts`, sharp): EXIF orientation applied, longest side at most 1600 px, WebP. A HEIC or HEIF photo sharp cannot read is kept as it came; any other file sharp cannot read is refused ("Soubor není obrázek."). Uploads must stay outside `public/`: Next.js serves files there itself after a restart, without `requireDevice()` and the routes' headers (`nosniff`, `Content-Security-Policy: sandbox`, private cache). sharp is a direct dependency and lands in the standalone build; the NAS builds the image on Alpine, so npm installs its musl binary there.
- Cards show a thumbnail: `/uploads/thumbs/<name>` (`thumbnailSrc` in `lib/recipes/photo-src.ts`) serves a WebP with the short side at 450 px, made on the first request by `readOrCreateThumbnail` (`lib/uploads/thumbnails.ts`) and kept in `uploads/thumbs`, so no migration is needed. `RecipePhoto` takes `size`: `"thumb"` loads lazily, `"full"` shows the thumbnail as its background until the large photo arrives, so the photo morph from a card never blinks. Both upload routes send `Cache-Control: private, max-age=31536000, immutable` (names are random and never reused).
- Photos saved before that are shrunk by `scripts/shrink-uploads.mjs` (`npm run shrink-uploads`; on the NAS `docker compose exec umai node scripts/shrink-uploads.mjs`). Without `--apply` it only lists what would change. It keeps each file's name and format, so the database and the photo names in backups stay valid, and rewrites a file only when the result is smaller.

## Recipe tags

- Tags are stored once in `tags` with a normalized `key` (`tagKey`: trimmed, lowercase, no diacritics) and linked through `recipe_tags`. Saving and deleting a recipe removes tags no recipe uses in the same transaction. The home filter lives in the URL (`?tag=`, plus `?q=` for the search text), updated with `window.history.replaceState`; the server sorts the home list by name with Czech collation (`lib/recipes/sort-recipes.ts`).

## Home sort

- Each device remembers its home sort in `devices.home_sort` (`name`, `newest`, `cooked`; default `name`), chosen from the "Řazení" menu beside the recipe count and saved by the server action `saveHomeSort` (`lib/actions/save-home-sort.ts`). `RecipeList` re-sorts the name-sorted list in the browser with `sortRecipes`, comparing only ISO strings and ids, so ties keep name order. "Nejnovější" uses `recipes.date` (recipes without one last, same dates by newer id), "Naposledy vařené" the last cook per recipe (`getLastCookedAtByRecipe`, never cooked last). The sort applies to search and filter results too.

## Favorites and cooks

- `recipes.favorite` is shared by all devices (no device id). The heart (`FavoriteButton`, `useOptimistic`) sits on the card, outside its link, and in the detail button bar. The home filter is `?fav=1`, written together with `?tag=` and `?q=`.
- `cooks` gets one row per cook-mode session when it reaches "Dobrou chuť!" (`recordCook`, guarded by a ref so stepping back and forward does not count twice). The home page shows the 6 most recently cooked recipes when no search or filter is active; the detail shows "Naposledy vařeno …" counted in calendar days in `Europe/Prague`.
- Cook notes: `cooks.note` ("Poznámka na příště", at most `COOK_NOTE_MAX_LENGTH` characters) is written from the done screen of cook mode through the cook id that `recordCook` returns (server action `saveCookNote` in `lib/actions/cook-notes.ts`, which uses the helpers in `lib/recipes/cooks.ts`). The detail lists the notes in its "Poznámky na příště" section, newest first. Deleting a note (server action `deleteCookNote`, same file) sets it to NULL and keeps the cook, so "Naposledy vařeno" is unchanged.
- "Náhodný recept" picks from the visible list minus recipes cooked in the last 7 Prague calendar days (`listRecipeIdsCookedSince`, `buildPickPool`), falling back to the whole list.
- Ingredient ticks in the detail mean "nachystáno" (prepared). They are stored per recipe in `localStorage` by `lib/recipes/prep-checks.ts`, expire after 12 h and are cleared when cook mode reaches "Dobrou chuť!". The cook mode checklist means "přidáno" (added) and stays separate.

## Timer push notifications

- Timers live in the browser (`components/timers/timers-provider.tsx`, `localStorage`). The provider syncs the running ones to the server with `syncTimerPushes`; the server stores one pending push per timer in `timer_pushes` (send time = server time + `remainingMs`), per device.
- `instrumentation.ts` starts `lib/push/push-scheduler.ts`: every 2 s it takes due pushes from SQLite and sends them with `web-push`, so pending pushes survive a restart. Gone subscriptions (404/410) are deleted.
- `public/sw.js` only shows notifications (no fetch handler, no caching) and is excluded from the proxy matcher. A notification click in a running app is handled by a message to the page (`open-url`, `components/layout/app-resume-handler.tsx`, which also calls `router.refresh()` when the app becomes visible after at least 60 s in the background), because iOS standalone apps ignore `WindowClient.navigate()`; with no window the worker opens one.
- VAPID keys come from `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` at runtime (the Docker image is built without `.env`, so no `NEXT_PUBLIC_` key); the layout passes the public key to the client. Without them push is off. Generate with `npx web-push generate-vapid-keys` once and keep them: existing browser subscriptions are bound to the public key, so new keys break push until each browser subscribes again.
- Times in step text ("15 min") are found by `lib/timers/step-times.ts` and are buttons only in cook mode. `Timer.source` (`step:{stepId}:{durationMs}`) stops a second timer for the same step time while one runs.
- On iOS push works only in the app added to the home screen.
- The notification shows even when the app is open: on iOS the worker cannot tell that the app is in the foreground. With notifications on (permission granted and push configured) the app does not ring its chime, the notification announces the timer; without them the chime rings.

## Share to Umai

- An iOS Shortcut in the share sheet posts the shared link to `POST /api/share` (`app/api/share/route.ts`, `Authorization: Bearer <token>`, JSON `{ "url": "..." }`; the body may be a whole share text, `extractSharedUrl` picks the link). The route is excluded from the proxy because the per-device share token is its auth (`lib/share/share-tokens.ts`, created and shown on `/settings/share`, which also has the Shortcut guide). It answers 202 at once ("Posláno do Umai"), 401 for a bad token, 400 for no link, a link over 2048 characters or a private host.
- The job goes into `share_imports` (`lib/share/share-imports.ts`; a link that is already saved gives "Už uloženo" at once, and the worker checks again before processing). YouTube links are stored in one form, `https://www.youtube.com/watch?v=ID`. `lib/share/share-worker.ts`, started from `instrumentation.ts`, runs one job at a time every 3 s, resets jobs interrupted by a restart (a job interrupted twice fails with a push), removes leftover `umai-share-*` temp folders and sends the result as a push (`share-notify.ts`, needs the VAPID keys).
- Pipeline (`lib/share/process-share-import.ts`): web pages go through `fetchRecipeSource` (it reads at most 2 Mi decoded characters and scans tags in linear time; keep new patterns linear, the hostile-page tests in `recipe-source.test.ts` guard this); YouTube, TikTok, Instagram and Facebook go through yt-dlp and ffmpeg (`lib/share/media-tools.ts`): metadata (over 20 min and live streams are refused), subtitles for YouTube, the media at most 720p, audio transcribed when there are no subtitles, 12 frames at most 1024 px. Text and frames go to Claude in one request (`buildVideoImportContent`). Recipes saved this way get `needsReview` and show "Ke kontrole" until opened.
- The runner image ships `ffmpeg` (apk) and the `yt-dlp_musllinux` binary (Dockerfile `ARG YTDLP_VERSION`). Sites change often: bump the default of `YTDLP_VERSION` in the Dockerfile to the latest release (https://github.com/yt-dlp/yt-dlp/releases) and redeploy; Dependabot does not see it. `--js-runtimes node` makes YouTube work with the image's node. The children get a minimal env (`PATH`, `HOME`, `TMPDIR`, `LANG`), so the server's API keys are not passed on; they still run as the same user. They run at a lower priority (nice 10) in their own process group, so a timeout kills yt-dlp's ffmpeg too.
- Env: `YTDLP_PATH` and `FFMPEG_PATH` (default: from `PATH`), `YTDLP_COOKIES_FILE` (optional Netscape cookies file for sites that want a login, e.g. `/app/data/cookies.txt`; keep it in `data/` and writable, yt-dlp rewrites it), `TRANSCRIPTION_URL` (`http://transcribe:8000` in Compose; unset skips the transcript and only the frames and the caption are used) and `TRANSCRIPTION_MODEL`.
- Transcription runs in the Compose service `transcribe` (speaches, CPU, `WHISPER__COMPUTE_TYPE=int8`, models cached in `./whisper-models`, owned by uid 1000). It does not download a model on the first request: after the first start run `docker compose exec transcribe curl -X POST http://localhost:8000/v1/models/deepdml/faster-whisper-large-v3-turbo-ct2` once (about 1.5 GB). Without it every transcription fails ("Přepis řeči selhal."). The smoke test measured a 60 s clip transcribed in about 30 s (about 2x faster than real time on the dev machine; the NAS is not measured), and the 60 min request timeout leaves room on slower hardware; the model unloads after 5 idle minutes and the next request loads it again.
- E2E: `e2e/fake-yt-dlp.mjs` and `e2e/fake-ffmpeg.mjs` (set through `YTDLP_PATH` and `FFMPEG_PATH` in `playwright.config.ts`) and the `/v1/audio/transcriptions` route of `e2e/fake-anthropic-api.mjs` (`TRANSCRIPTION_URL`) let `e2e/share.spec.ts` share a TikTok through `/api/share`.

## AI recipe upgrade

- "Vylepšit pomocí AI" in the detail menu opens the upgrade page (`components/recipes/recipe-upgrade.tsx`). It calls `proposeRecipeUpgrade` on mount (one paid request, guarded by a ref) and shows a word diff of the changed steps and ingredient notes (`lib/recipes/text-diff.ts`). "Doladit" sends the current proposal plus a note (`AI_NOTE_MAX_LENGTH`) for a new proposal; "Uložit" calls `applyRecipeUpgrade`.
- Server actions are in `lib/actions/upgrade-recipe.ts`, the shared rules (Zod `upgradeProposalSchema`, `validateUpgradeProposal`, `buildUpgradeMessage`, `applyUpgradeProposal`) in `lib/recipes/recipe-upgrade.ts`; the amount rules are shared with the import (`lib/import/scalable-amount-rules.ts`). A proposal is valid only with the same step ids in the same order, every ingredient id and no blanked existing note.
- Saving updates steps and ingredient notes in place, so ids stay (shopping list ticks keep carrying over) and the action redirects to the detail with `RedirectType.replace`. The AI may add ingredient notes but never remove or blank existing ones.
- E2E: `e2e/fake-anthropic-api.mjs` answers an upgrade request (system prompt contains "vylepšuje uložený recept") with the recipe's steps plus "Přidejte {1} lžíci."

## Import from a photo

- The "Fotka" source of the import takes up to 8 photos. The browser resizes each one at a time to a JPEG (`lib/import/resize-photo.ts`: longest side 1568 px, EXIF orientation applied, quality 0.85, retried at 0.7 over `MAX_PHOTO_BASE64_LENGTH`) and sends them to `importRecipeFromPhotos` (`lib/actions/import-recipe.ts`), which checks them with `validateImportPhotos` (`lib/import/import-prompt.ts`).
- One Claude request gets all photos as image blocks; the photos are not stored, so `imageUrl` is always null.
- E2E: `e2e/fake-anthropic-api.mjs` answers image requests with the same Guacamole recipe; the spec reads `/last-request` to check the image blocks.

## Shopping list

- `/shopping` is backed by `shopping_recipes` (one row per recipe on the list, with the chosen portions) and `shopping_items` (own items have `recipe_id`, `amount` and `unit` NULL; recipe items copy the ingredient name and its amount scaled to the portions). Deleting a recipe removes its rows by cascade.
- "Do nákupu" in the detail copies the ingredients at add time; adding again replaces that recipe's items and carries ticks over by `ingredient_id` (not a foreign key, the old id only matters for the carry-over). The button reads "V nákupu" or "Upravit nákup" when the portions differ.
- Rows are merged for display by `lib/shopping/merge-items.ts`: recipe items with the same name (no case, no diacritics), the same unit group (g/kg, ml/l, or the same unit text) and the same tick state become one summed row; own items are never merged. Ticking a row ticks all its items.
- Ingredients ticked as "nachystáno" in the detail are left out when adding. `shopping_recipes.skipped_ingredient_ids` (JSON array) stores the ids left out at add time, so the button (`lib/shopping/shopping-button-state.ts`) offers "Upravit nákup" when the prepared set changes, even after "Smazat odškrtnuté" removed bought items. With every ingredient prepared it reads "Vše mám" and is disabled.
- Saving a recipe re-inserts its ingredients with new ids, so "Upravit nákup" after any edit of the recipe does not carry over that recipe's ticks.
- `groupShoppingRows` (`lib/shopping/group-rows.ts`) orders the page: own items first, then one group per recipe, then "Do víc receptů" with rows summed from more recipes. Only that last group shows the recipe names; elsewhere they are for screen readers.
- "Smazat odškrtnuté" deletes ticked items and drops recipes left without items.

## Unit conversion

- `formatQuantity` (`lib/recipes/quantity.ts`) is the only amount formatter: g/ml switch to kg/l from 1000 and back below it, other units round to quarters (¼ ½ ¾). `formatQuantityRange` formats a range with it.
- Amounts in lžíce, lžička or hrnek open a popover with grams and millilitres (`ConvertibleAmount`). A yellow underline marks them, like the step times in cook mode; there is no icon. The grams per lžíce table lives in `lib/recipes/spoon-conversion.ts`, matched by word stems without diacritics; the earliest match wins, so in step text only the words after the amount up to the first punctuation count.
- The cook checklist has no popover (also not in its notes, `convertAmounts={false}`): its row is a button.

## Amount ranges

- `ingredients.amount_max` and `shopping_items.amount_max` (`amountMax`) hold the upper end of a range ("10–12 ks"). It is set only when `amount` is set and `amountMax > amount`; `normalizeAmountMax` (`lib/recipes/amount-range.ts`) enforces this in `createRecipe`, `updateRecipe` and the import mapping, so a bad AI range is dropped silently. The form field "do" refuses it ("Musí být víc než množství").
- `formatQuantityRange` shares the unit when both ends format to the same one ("800–900 g") and keeps both otherwise ("800 g–1,2 kg"). Both ends scale with the portions; the spoon popover converts both.
- The shopping list copies `amountMax` scaled like `amount`; merged rows sum lower and upper ends separately (an item without a range adds its amount to both).
- The import schema has `amountMax` (null for a single amount); the step rule writes a range as `{10}–{12 ks}`. The upgrade gets `amountMax` in its recipe JSON.

## Recipe source link

- `recipes.sourceUrl` holds the link a recipe came from, stored in the share form (`normalizeSourceUrl`: no `www.`/`m.`, no trailing slash or tracking params, one YouTube form), so the share dedupe ("Už uloženo") and the backup restore match it. `parseSourceUrlField` (`lib/recipes/source-link.ts`) turns the form field into that value: empty, non-http(s) or over 2048 characters becomes null.
- The link import returns `sourceUrl` with the recipe (`ImportResult`); the add flow passes it to the form, which sends it unseen on create. Text, photo and "Ručně" leave it empty. The edit form shows "Odkaz na zdroj", where an empty field clears the link.
- The end of the detail shows a chip (`RecipeLinks`, `describeSourceLink`): Instagram, YouTube, TikTok, Facebook or the domain, opening the link in a new tab. A stored value `parseUrl` rejects shows no chip.
- `parseUrl` lives in `lib/import/parse-url.ts` with no node imports, so client code can use `lib/share/shared-url.ts`; `lib/import/recipe-source.ts` imports `node:dns`.

## Share and print a recipe

- The detail's `⋯` menu has "Sdílet text" and "Vytisknout"; both use the portions chosen in the detail. The app is private, so the text and the printout carry the whole recipe instead of a link.
- "Sdílet text" builds the text with `buildRecipeShareText` (`lib/recipes/recipe-share-text.ts`: `*name*` for WhatsApp bold, `•` ingredients, numbered steps with amounts as plain scaled text, the source link) and hands it to `shareOrCopyText` (`lib/recipes/share-or-copy.ts`): the share sheet, or the clipboard with "Zkopírováno" where `navigator.share` is missing or refused. The message uses `aria-live`, not `role="status"`, which the portion stepper owns.
- `/recipes/[id]/print?portions=N` lives in the route group `(print)`, outside the app layout, and renders `RecipePrintSheet` on A4 (`@page` in the component): photo with a "Bez fotky" toggle, ingredients, steps, cook notes, the Umai logo (`public/brand/umai-horizontal-on-light.svg`, the wordmark recoloured for white paper) and a QR code of the source made on the server by `sourceQrSvg` (`lib/print/source-qr.ts`, `qrcode`). The print dialog opens only from its "Vytisknout" button. The root layout's status bar strip is `print:hidden`.
- iOS home screen apps ignore `window.print()`, so there (`isHomeScreenApp`, `lib/print/share-pdf.ts`) the button shares a PDF through `navigator.share({ files })`; the share sheet has Print and Save to Files. The PDF comes from `/recipes/[id]/print/pdf?portions=N&photo=0` (`renderRecipePdf` in `lib/print/recipe-pdf.tsx`, `@react-pdf/renderer`), a second copy of the sheet's layout: change both together. Over 10 ingredients (`usesWideIngredientList`, `lib/print/print-layout.ts`) both put the ingredients above the steps in two columns, so the list stays on the first page. In react-pdf a `lineHeight` needs a `fontSize` in the same style, otherwise it is resolved against 18 pt. The page fetches it ahead because iOS refuses `navigator.share()` a few seconds after the tap. react-pdf reads only JPEG and PNG, so the WebP upload goes through sharp; a photo from another host is left out. Its fonts are the TTFs in `assets/fonts` (OFL), which the Dockerfile copies into the image because the standalone build does not trace them.

## Backup

- `/settings/backup` (admin only, linked from the "Správa" group on `/settings`) downloads all recipes as `umai-zaloha-YYYY-MM-DD.json` (route `app/(app)/settings/backup/download/route.ts`, `Content-Disposition: attachment`) and restores a file through the server action `restoreBackupAction` (`lib/actions/backup.ts`). The shape and the Zod check are in `lib/backup/backup-format.ts`, building in `lib/backup/export-backup.ts`, merging in `lib/backup/restore-backup.ts`.
- The file holds recipes with ingredients, steps, tag names and cooks, no database ids. Photos are kept only by file name; the files in `uploads/` are backed up with that folder. Devices, push, share tokens and the shopping list are not included.
- Restore only adds, in one transaction: a recipe is skipped when one with the same `sourceUrl` exists, or, without a `sourceUrl`, with the same name (`tagKey` normalization). Only recipes that existed before the restore count, so same-named recipes inside one file are all added. An invalid file changes nothing ("Soubor není záloha Umai.").

## How to work with the user

This is a learning project: the user wants to learn React and try out Next.js. Since 2026-12-05 Claude writes most of the code, using subagents, so the plan gets finished faster. The user writes only the items marked **(user)** in `docs/superpowers/plans/2026-11-21-umai-roadmap.md` ("How we work" there has the rules).

- For a **(user)** item: write the tests and a skeleton, explain the concepts, point to docs, review. Do not write its logic unless the user says "napiš mi to".
- Everything else: implement it, review the subagents' output, commit per step.

## Update this file

When a change adds a command, a convention or a part that works in a non-obvious way, add it here in the same PR: commands under "Commands", each feature in its own section.
