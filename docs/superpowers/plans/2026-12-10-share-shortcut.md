# Share to Umai Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** An iOS Shortcut posts a shared URL to Umai; a background worker turns the web page or video (caption, transcript, frames) into a recipe, saves it marked "Ke kontrole" and sends a push.

**Architecture:** `POST /api/share` (bearer share token) queues a job in SQLite. A worker started from `instrumentation.ts` processes one job at a time: web URLs reuse `fetchRecipeSource`; video URLs go through `yt-dlp`, `ffmpeg` and an OpenAI-compatible Whisper service (`TRANSCRIPTION_URL`), then one Claude request. External tools are injected so tests and E2E use fakes.

**Tech Stack:** Next.js 16 route handler, Drizzle + better-sqlite3, `@anthropic-ai/sdk` (existing import setup), `yt-dlp` and `ffmpeg` child processes, `web-push`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-share-shortcut-design.md`

## Global Constraints

- Branch `share-target`, one commit per task, messages in English without Co-Authored-By.
- No em dash anywhere (code, comments, docs, commits); arrows written as `->`.
- UI and notification copy in Czech, exact strings: `Recept uložen: {name}`, `Recept se nepodařilo uložit: {reason}`, `Už uloženo: {name}`, `Posláno do Umai`, badge `Ke kontrole`.
- Video limit 20 min (`MAX_VIDEO_SECONDS = 1200`); at most 12 frames (`MAX_VIDEO_FRAMES = 12`), longest side 1024 px, JPEG.
- Never bypass `isPrivateHost` / `assertPublicUrl`; every fetched URL (shared page, thumbnail) goes through the public-URL check.
- Tool paths from env: `YTDLP_PATH` (default `yt-dlp`), `FFMPEG_PATH` (default `ffmpeg`); `YTDLP_COOKIES_FILE` optional; `TRANSCRIPTION_URL` optional (skip transcript when unset); `TRANSCRIPTION_MODEL` optional.
- Temp files in `fs.mkdtemp(os.tmpdir() + "/umai-share-")`, removed in `finally`.
- Files with `"use server"` export only async actions; helpers live in plain modules.
- Before each commit: `npm run format && npm run lint && npm run typecheck && npm test`.
- New recipes write `description: null` (the column is going away, roadmap item).

## Review Focus

1. Shortcut shares text with a URL inside ("Koukni https://vm.tiktok.com/x") instead of a bare URL -> the endpoint takes the first http(s) URL from `url`; test in Task 4.
2. The same reel shared twice in a row while the first is still processing, and again after it finished -> one job, then "Už uloženo"; tests in Task 3 and Task 4.
3. The server restarts mid-job -> the job is retried once, then fails with a message, never stuck in `processing`; test in Task 3.
4. Video with music only and no caption (no speech, recipe only on screen) -> frames still go to Claude and a recipe is saved; test in Task 8.
5. `yt-dlp` fails because Instagram wants a login -> failure push says `Příspěvek vyžaduje přihlášení.`, temp folder is gone; test in Task 8.

---

### Task 1: Schema, migration and share tokens

**Files:**

- Modify: `db/schema.ts`
- Create: `drizzle/0011_*.sql` (via `npx drizzle-kit generate`)
- Create: `lib/share/share-tokens.ts`, `lib/share/share-tokens.test.ts`

**Interfaces:**

- Produces: tables `shareTokens` (`id`, `deviceId` FK cascade, `tokenHash` unique, `createdAt`, `lastUsedAt` nullable; unique on `deviceId`), `shareImports` (`id`, `deviceId` FK cascade, `url`, `sourceUrl` (normalized), `status` text `"queued" | "processing" | "done" | "failed"`, `attempts` int default 0, `recipeId` FK set null, `error` nullable, `createdAt`, `finishedAt` nullable; index on `status`), `recipes.sourceUrl` (`source_url`, nullable, indexed), `recipes.needsReview` (`needs_review`, boolean default false).
- Produces: `createShareToken(deviceId: number): Promise<string>` (replaces an existing one, returns the plain token, 32 random bytes base64url), `findDeviceIdByShareToken(token: string): Promise<number | null>` (updates `lastUsedAt`), `revokeShareToken(deviceId: number): Promise<void>`, `hasShareToken(deviceId: number): Promise<boolean>`.

- [x] **Step 1: Write failing tests** in `share-tokens.test.ts` (use the test DB setup the existing `lib/auth/devices.test.ts` uses): `creates a token that resolves to its device`, `a second token replaces the first` (old token -> null), `revoke removes the token`, `unknown token -> null`, `stores only a hash` (row `tokenHash !== token`), `revoking the device removes its token` (cascade).
- [x] **Step 2: Run** `npx vitest run lib/share/share-tokens.test.ts` – expected FAIL.
- [x] **Step 3: Add the schema** and generate the migration with `npx drizzle-kit generate`; implement `share-tokens.ts` with SHA-256 like `lib/auth/devices.ts`.
- [x] **Step 4: Run the tests** – expected PASS.
- [x] **Step 5: Commit** `Add share tokens, share imports and recipe review columns`

### Task 2: Shared URL helpers

**Files:**

- Create: `lib/share/shared-url.ts`, `lib/share/shared-url.test.ts`

**Interfaces:**

- Produces: `type SharedSourceKind = "instagram" | "tiktok" | "facebook" | "youtube" | "web"`; `extractSharedUrl(input: string): URL | null` (first http(s) URL in the text); `classifySharedUrl(url: URL): SharedSourceKind`; `normalizeSourceUrl(url: URL): string` (lowercase host without `www.`/`m.`, drop hash, drop `utm_*`, `igsh`, `igshid`, `si`, `fbclid`, `feature` params, drop trailing slash; YouTube `youtu.be/ID` and `/shorts/ID` -> `youtube.com/watch?v=ID`).

- [x] **Step 1: Write failing tests:** `extractSharedUrl("Koukni https://vm.tiktok.com/ZMabc/ !")` -> `https://vm.tiktok.com/ZMabc/`; `extractSharedUrl("bez odkazu")` -> null; `ftp://x` -> null. `classifySharedUrl`: `www.instagram.com/reel/x` -> instagram, `vm.tiktok.com` and `www.tiktok.com` -> tiktok, `fb.watch/x` and `m.facebook.com/reel/1` -> facebook, `youtu.be/x`, `www.youtube.com/shorts/x`, `m.youtube.com/watch?v=x` -> youtube, `www.toprecepty.cz/r` -> web, `instagram.com.evil.cz` and `notinstagram.com` -> web (exact domain or its subdomain only). `normalizeSourceUrl`: `https://www.instagram.com/reel/ABC/?igsh=xyz` -> `https://instagram.com/reel/ABC`; `https://youtu.be/ID?si=1` and `https://www.youtube.com/shorts/ID` -> `https://youtube.com/watch?v=ID`; `https://web.cz/r?id=5&utm_source=x#top` -> `https://web.cz/r?id=5`.
- [x] **Step 2: Run** `npx vitest run lib/share/shared-url.test.ts` – expected FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Classify and normalize shared URLs`

### Task 3: Share import queue

**Files:**

- Create: `lib/share/share-imports.ts`, `lib/share/share-imports.test.ts`

**Interfaces:**

- Consumes: Task 1 tables, `normalizeSourceUrl` (Task 2).
- Produces:
  - `type ShareImport = typeof shareImports.$inferSelect`
  - `enqueueShareImport(deviceId: number, url: URL): Promise<{ kind: "queued" | "pending"; id: number } | { kind: "duplicate"; recipeId: number; recipeName: string }>` – `duplicate` when a recipe has the same `sourceUrl`; `pending` when the same device has a `queued`/`processing` job with the same `sourceUrl`.
  - `takeNextShareImport(): Promise<ShareImport | null>` – oldest `queued`, sets `processing`, `attempts + 1`, in one transaction.
  - `completeShareImport(id: number, recipeId: number): Promise<void>`, `failShareImport(id: number, error: string): Promise<void>` (set `finishedAt`).
  - `recoverInterruptedShareImports(): Promise<void>` – `processing` with `attempts < 2` -> `queued`; otherwise `failed` with `Zpracování bylo přerušeno.`
  - `listRecentShareImports(deviceId: number, limit = 10): Promise<(ShareImport & { recipeName: string | null })[]>` newest first.

- [x] **Step 1: Write failing tests:** `queues a new URL`; `same device and URL while queued -> pending, no second row`; `same URL with tracking params counts as the same`; `URL of an existing recipe -> duplicate with its id and name`; `takes the oldest queued job and marks it processing`; `takeNext returns null when nothing is queued`; `recover requeues a job interrupted once and fails one interrupted twice` (error text exact); `listRecent returns this device's jobs newest first with the recipe name`.
- [x] **Step 2: Run** `npx vitest run lib/share/share-imports.test.ts` – expected FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Queue shared URLs for import`

### Task 4: Share endpoint and push helper

**Files:**

- Create: `app/api/share/route.ts`, `app/api/share/route.test.ts`
- Create: `lib/share/share-notify.ts`, `lib/share/share-notify.test.ts`
- Modify: `proxy.ts` (let `/api/share` through without the cookie), its test if one exists

**Interfaces:**

- Consumes: `findDeviceIdByShareToken` (Task 1), `extractSharedUrl` (Task 2), `enqueueShareImport` (Task 3), `isPrivateHost` (`lib/import/recipe-source.ts`), `sendPushToDevice` (`lib/push/send-push.ts`).
- Produces: `notifyShareResult(deviceId: number, payload: PushPayload): Promise<void>` – sends with `web-push` when `getVapidConfig()` is set (calls `setVapidDetails` once), no-op otherwise; tag `share-{id}` chosen by the caller.
- Route contract: `POST` JSON `{ url: string }`, header `Authorization: Bearer <token>`. 401 `{ message: "Neplatný token." }` without a valid token; 400 `{ message: "Ve sdíleném obsahu není odkaz." }` when no URL; 400 `{ message: "Adresy z lokální sítě nejsou povolené." }` for private hosts; 202 `{ message: "Posláno do Umai" }` for queued/pending; 202 `{ message: "Už uloženo: {name}" }` for duplicate, plus a push with that title and `url: /recipes/{id}`.

- [x] **Step 1: Write failing tests** for the route (call the exported `POST` with a `Request`, mock `notifyShareResult`): each status and message above; text with a URL inside is accepted; duplicate sends the push. For the proxy: `POST /api/share` without a cookie is not 401.
- [x] **Step 2: Run** `npx vitest run app/api/share lib/share/share-notify.test.ts` – expected FAIL.
- [x] **Step 3: Implement** the route, `share-notify.ts` and the proxy exception (exact path match `/api/share`).
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Accept shared URLs from the iOS Shortcut`

### Task 5: Reusable Claude import and saving an imported recipe

**Files:**

- Create: `lib/import/claude-import.ts` (move `importedRecipeSchema`, `ImportedRecipe`, `ImportResult`, `SYSTEM_PROMPT` and `requestImportedRecipe` out of `lib/actions/import-recipe.ts`, which keeps its two actions and imports from here)
- Create: `lib/recipes/save-imported-recipe.ts`, `lib/recipes/save-imported-recipe.test.ts`
- Modify: `lib/import/recipe-source.ts` (export `fetchPublicUrl(url: URL): Promise<Response>`, the current `fetchPublicPage`), `e2e/fake-anthropic-api.mjs` (`noRecipeReason: null` in `FAKE_RECIPE`)

**Interfaces:**

- Produces: schema field `noRecipeReason: z.string().nullable().describe("Když podklady neobsahují recept, krátký důvod česky; jinak null")`; `requestImportedRecipe(content, existingTags)` returns `{ ok: false, error: "V podkladech není recept." }` when `noRecipeReason` is set (the link and photo imports get this too).
- Produces: `saveImportedRecipe(recipe: ImportedRecipe, options: { sourceUrl: string; image: string | null }): Promise<number>` – one transaction like `createRecipe` (ingredients with `normalizeAmountMax`, steps, `setRecipeTags`), `needsReview: true`, `description: null`, `date` now.
- Produces: `downloadRecipeImage(url: string): Promise<string | null>` in `lib/recipes/recipe-utils.ts` – `fetchPublicUrl`, only `image/jpeg|png|webp`, at most 5 MB, saved to `public/uploads/{uuid}.{ext}`; returns null on any failure.

- [x] **Step 1: Write failing tests:** `saves ingredients, steps and tags and marks the recipe for review`, `stores the source URL`, `drops a bad amount range` (amountMax <= amount -> null); `downloadRecipeImage` returns null for a private host and for `text/html`.
- [x] **Step 2: Run** `npx vitest run lib/recipes/save-imported-recipe.test.ts` – expected FAIL.
- [x] **Step 3: Implement**, moving code without changing the link and photo import behavior.
- [x] **Step 4: Run** `npm run typecheck && npx vitest run lib` – expected PASS.
- [x] **Step 5: Commit** `Share the Claude import and save imported recipes for review`

### Task 6: Media tools

**Files:**

- Create: `lib/share/media-tools.ts`, `lib/share/media-tools.test.ts`

**Interfaces:**

- Produces:
  - `type VideoMetadata = { title: string; description: string; durationSeconds: number | null; thumbnailUrl: string | null; subtitleLanguages: string[] }`
  - `type MediaTools = { readMetadata(url: string): Promise<VideoMetadata>; downloadSubtitles(url: string, dir: string): Promise<string | null>; downloadMedia(url: string, dir: string): Promise<string>; extractAudio(mediaPath: string, dir: string): Promise<string>; extractFrames(mediaPath: string, dir: string, durationSeconds: number | null): Promise<string[]> }`
  - `createMediaTools(env = process.env): MediaTools` – `execFile` with timeouts (metadata 60 s, download 180 s, ffmpeg 120 s); `--cookies $YTDLP_COOKIES_FILE` when set; subtitles: `cs` then `en`, manual before automatic, as `vtt`; audio mono 16 kHz `mp3`; frames at `frameTimestamps`, scaled so the longest side is 1024.
  - `class MediaToolError extends Error` with user-facing Czech message.
  - Pure helpers: `frameTimestamps(durationSeconds: number | null, max = MAX_VIDEO_FRAMES): number[]`, `subtitlesToText(vtt: string): string`, `describeYtDlpError(stderr: string): string`.

- [x] **Step 1: Write failing tests** for the pure helpers: `frameTimestamps(60)` -> 12 values, evenly spaced, all inside (0, 60); `frameTimestamps(5)` -> at most 5 (one per second); `frameTimestamps(null)` -> `[1]`. `subtitlesToText` drops the header, cue timings, tags like `<c>` and repeated lines from auto captions. `describeYtDlpError`: stderr with "login" or "cookies" -> `Příspěvek vyžaduje přihlášení.`; "Private video" -> `Příspěvek je soukromý.`; "Unsupported URL" -> `Tenhle odkaz neumím stáhnout.`; else `Video se nepodařilo stáhnout.`
- [x] **Step 2: Run** `npx vitest run lib/share/media-tools.test.ts` – expected FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Read shared videos with yt-dlp and ffmpeg`

### Task 7: Transcription client

**Files:**

- Create: `lib/share/transcribe.ts`, `lib/share/transcribe.test.ts`

**Interfaces:**

- Produces: `createTranscriber(env = process.env, fetchImpl = fetch): ((audioPath: string) => Promise<string>) | null` – null without `TRANSCRIPTION_URL`; otherwise posts multipart `file` + `model` (`TRANSCRIPTION_MODEL`, default left to the builder, matching the image chosen in Task 12) to `${TRANSCRIPTION_URL}/v1/audio/transcriptions`, timeout 10 min, returns `text`; throws `MediaToolError("Přepis řeči selhal.")` on a non-2xx answer.

- [x] **Step 1: Write failing tests** with a fake fetch: `returns null without TRANSCRIPTION_URL`, `posts the file and model to the transcription endpoint`, `returns the text`, `throws the Czech error on 500`.
- [x] **Step 2: Run** `npx vitest run lib/share/transcribe.test.ts` – expected FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Transcribe shared videos through the Whisper service`

### Task 8: Processing pipeline

**Files:**

- Create: `lib/share/process-share-import.ts`, `lib/share/process-share-import.test.ts`
- Modify: `lib/import/import-prompt.ts` (+ test) with `buildVideoImportContent`

**Interfaces:**

- Consumes: Tasks 2, 5, 6, 7.
- Produces: `buildVideoImportContent(input: { url: string; title: string; caption: string; transcript: string | null; frames: string[] /* base64 JPEG */ }, existingTags: string[]): Anthropic.Beta.BetaContentBlockParam[]` – a text block naming each part (`Popisek`, `Přepis řeči` or `Přepis řeči: není k dispozici`, `Snímky z videa`), saying the recipe may be split across them and frames often show amounts, then the frames as image blocks.
- Produces: `type ShareImportDeps = { media: MediaTools; transcribe: ((audioPath: string) => Promise<string>) | null; requestRecipe: typeof requestImportedRecipe; fetchSource: typeof fetchRecipeSource; saveRecipe: typeof saveImportedRecipe; downloadImage: typeof downloadRecipeImage; listTags: typeof listTagNames }` and `processShareImport(job: Pick<ShareImport, "url" | "sourceUrl">, deps: ShareImportDeps): Promise<{ ok: true; recipeId: number; recipeName: string } | { ok: false; error: string }>`.
- Behavior: web kind -> `fetchSource` + `buildImportMessage`; video kind -> metadata, reject `durationSeconds > MAX_VIDEO_SECONDS` with `Video je delší než 20 minut.`, YouTube subtitles first, else download + audio + transcribe (skipped when `transcribe` is null), frames, one `requestRecipe`; image: imported `imageUrl` for web, `thumbnailUrl` for video, through `downloadImage`. All `MediaToolError` and fetch errors become `{ ok: false, error: message }`; the temp dir is removed in every case.

- [x] **Step 1: Write failing tests** with fake deps: `web URL uses the page source and saves the recipe`; `YouTube with subtitles does not download the media`; `TikTok downloads, transcribes and sends frames`; `without a transcriber the recipe comes from caption and frames` (content text contains `Přepis řeči: není k dispozici`, image blocks present); `music-only video with empty caption still sends frames`; `too long video fails before download`; `login error fails with Příspěvek vyžaduje přihlášení.`; `no recipe in the answer fails with V podkladech není recept.`; `temp dir is gone after success and after failure`; `thumbnail download failure still saves the recipe without an image`.
- [x] **Step 2: Run** `npx vitest run lib/share/process-share-import.test.ts lib/import/import-prompt.test.ts` – expected FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Turn shared pages and videos into recipes`

### Task 9: Worker

**Files:**

- Create: `lib/share/share-worker.ts`, `lib/share/share-worker.test.ts`
- Modify: `instrumentation.ts`

**Interfaces:**

- Consumes: Tasks 3, 4, 8.
- Produces: `runShareImportTick(deps: ShareImportDeps, notify: typeof notifyShareResult): Promise<boolean>` (true when a job ran) and `startShareWorker(intervalMs = 3000): void` (skips during build like `startPushScheduler`, global flag against double start, calls `recoverInterruptedShareImports` once, one tick at a time; runs without VAPID, only the push is skipped).
- Pushes: success `{ title: "Recept uložen: {name}", body: "Klepni a zkontroluj ho.", url: "/recipes/{id}", tag: "share-{jobId}" }`; failure `{ title: "Recept se nepodařilo uložit: {reason}", body: job url, url: "/settings/share", tag: "share-{jobId}" }`.

- [x] **Step 1: Write failing tests:** `completes the job and notifies with the recipe link`; `fails the job and notifies with the reason`; `an unexpected exception fails the job with Něco se pokazilo.` and logs it; `returns false when nothing is queued`.
- [x] **Step 2: Run** `npx vitest run lib/share/share-worker.test.ts` – expected FAIL.
- [x] **Step 3: Implement** and start it from `instrumentation.ts` next to the push scheduler.
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Process shared URLs in the background`

### Task 10: "Ke kontrole" badge

**Files:**

- Modify: `components/recipes/recipe-card.tsx` (+ test), `app/(app)/recipes/[id]/page.tsx`, `lib/actions/update-recipe.ts` (+ test)
- Create: `lib/recipes/review.ts` with `markRecipeReviewed(recipeId: number): Promise<void>` (+ test), server action `markRecipeReviewedAction(recipeId: number)` in `lib/actions/mark-recipe-reviewed.ts` (`requireDevice()`), and a tiny client component `components/recipes/mark-reviewed.tsx` rendered by the detail

**Interfaces:**

- Consumes: `recipes.needsReview` (Task 1).
- Behavior: the card shows a small `Ke kontrole` badge when `needsReview`; the flag is cleared from a client effect in the detail (`MarkReviewed`, calls the action once when `needsReview`, guarded by a ref like `recordCook`), never during the server render, because card links are prefetched; `updateRecipe` sets `needsReview: false`.

- [x] **Step 1: Write failing tests:** card renders `Ke kontrole` only when `needsReview` is true; `markRecipeReviewed` clears the flag; `updateRecipe` clears the flag; `MarkReviewed` calls the action once and not at all when `needsReview` is false.
- [x] **Step 2: Run** `npx vitest run components/recipes/recipe-card.test.tsx lib/recipes/review.test.ts lib/actions/update-recipe.test.ts` – expected FAIL.
- [x] **Step 3: Implement**, matching the card's existing badge/chip styles; change nothing else on the card.
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Mark shared recipes for review until opened`

### Task 11: Share settings page

**Files:**

- Create: `app/(app)/settings/share/page.tsx`, `components/settings/share-settings.tsx` (+ test), `lib/actions/share-token.ts` (+ test)
- Modify: `components/layout/navbar.tsx` (first read how the Nastavení item is gated today; change only that one item: href `/settings/share`, shown to every device), `/settings/share` links to `/settings/devices` for admins

**Interfaces:**

- Consumes: Task 1 token functions, `listRecentShareImports` (Task 3), `EnablePushButton` (`components/timers/enable-push-button.tsx`), `listSubscriptions` (`lib/push/push-store.ts`).
- Produces: actions `createDeviceShareToken(): Promise<{ token: string }>` and `revokeDeviceShareToken(): Promise<void>`, both `requireDevice()` and acting on the current device only.
- Page: heading `Sdílení do Umai`; step-by-step Shortcut guide (Zkratky -> nová zkratka -> "Zobrazit ve sdílecím listu", přijímá URL a text -> akce "Získat URL ze vstupu" -> "Získat obsah URL" na `{origin}/api/share`, metoda POST, hlavička `Authorization: Bearer <token>`, JSON `url` = URL -> "Zobrazit výsledek" s hodnotou `message`); button `Vytvořit token` (or `Vytvořit nový token` when one exists) shows the token once with a copy button; `Zrušit token`; warning with `EnablePushButton` when the device has no push subscription; list of the last 10 imports with status, recipe link or error.

- [x] **Step 1: Write failing tests:** actions create and revoke only the current device's token; the component shows the token after creating, the warning without push, and each import status (`Ve frontě`, `Zpracovává se`, recipe link, error text).
- [x] **Step 2: Run** `npx vitest run components/settings lib/actions/share-token.test.ts` – expected FAIL.
- [x] **Step 3: Implement**, reusing the devices settings page layout.
- [x] **Step 4: Run** – expected PASS.
- [x] **Step 5: Commit** `Add the share settings page with the Shortcut guide`

### Task 12: Docker, Compose and docs

**Files:**

- Modify: `Dockerfile`, `docker-compose.yml`, `CLAUDE.md`, `docs/superpowers/plans/2026-11-21-umai-roadmap.md`

- [x] **Step 1: Runner image:** `apk add --no-cache ffmpeg`, fetch the `yt-dlp_musllinux` release binary to `/usr/local/bin/yt-dlp` and `chmod +x`, with a `YTDLP_VERSION` build arg (pinned release tag) so the layer is not silently cached; Dependabot cannot bump it, so CLAUDE.md says how to update it. Check: `docker build -t umai-test . && docker run --rm --entrypoint sh umai-test -c "yt-dlp --version && ffmpeg -version | head -1"` prints both versions.
- [x] **Step 2: Compose:** service `transcribe` (a CPU Whisper server with an OpenAI-compatible `/v1/audio/transcriptions`, pinned tag, model cache volume `./whisper-models`, `restart: unless-stopped`, no published port, `large-v3-turbo` int8); `umai` gets `TRANSCRIPTION_URL=http://transcribe:8000` (port per the image) and `TRANSCRIPTION_MODEL`. Check: `docker compose config` is valid. Find out whether the image downloads the model on first request or needs an explicit pull, and document it.
- [x] **Step 2b: Smoke test with the real tools** (built image plus the real `transcribe` container, locally or on the NAS): run the exact `readMetadata` invocation from `createMediaTools` on one public YouTube Short and one public TikTok, one `downloadMedia` + `extractAudio` + `extractFrames`, and one `curl -F file=@audio.mp3 -F model=... $TRANSCRIPTION_URL/v1/audio/transcriptions`. Check whether `yt-dlp` needs a JS runtime for YouTube and picks up the image's `node` (add the flag if not). Fix flags in `media-tools.ts` if anything fails. Write the results in the PR.
- [x] **Step 3: Docs:** CLAUDE.md section "Share to Umai" (endpoint, token, worker, pipeline, env vars incl. `YTDLP_COOKIES_FILE` in `data/`, E2E fakes); roadmap: replace the PWA share target line with the Shortcut item and a note that iOS has no Web Share Target.
- [x] **Step 4: Commit** `Ship yt-dlp, ffmpeg and the Whisper service`

### Task 13: E2E

**Files:**

- Create: `e2e/fake-yt-dlp.mjs`, `e2e/fake-ffmpeg.mjs`, `e2e/share.spec.ts`
- Modify: `e2e/fake-anthropic-api.mjs` (answer `POST /v1/audio/transcriptions` with `{ text: "Rozmačkej avokádo." }`, routed before the existing `JSON.parse` of the body, since that request is multipart), `playwright.config.ts` (server env `YTDLP_PATH`, `FFMPEG_PATH`, `TRANSCRIPTION_URL=${FAKE_ANTHROPIC_URL}`), `e2e/helpers.ts` if a token helper fits there

- [x] **Step 1: Fakes:** `fake-yt-dlp.mjs` prints metadata JSON (`title`, `description: "Guacamole recept"`, `duration: 30`, `thumbnail: null`) for `--dump-json`, writes a small file for downloads; `fake-ffmpeg.mjs` writes the requested output files (a tiny valid JPEG for frames, any bytes for audio).
- [x] **Step 2: Spec** "share a TikTok to Umai": pair, open `/settings/share`, create a token, `request.post("/api/share", { headers: { Authorization: "Bearer " + token }, data: { url: "https://www.tiktok.com/@kuchar/video/1" } })` -> 202 `Posláno do Umai`; poll the home page until `Guacamole` with `Ke kontrole` shows (timeout 30 s); the second post of the same URL -> `Už uloženo: Guacamole`; a bad token -> 401; the settings list shows the recipe link. Delete the recipe in `afterEach`/`finally` so it runs even when an assertion fails (`smoke.spec.ts` expects an empty list).
- [x] **Step 3: Run** `npm run test:e2e -- share` (with `E2E_PORT` when 3100 is taken) – expected PASS; then the full `npm run test:e2e`.
- [x] **Step 4: Commit** `Test sharing a video to Umai end to end`

---

After Task 13: push the branch, open a PR with the manual test steps (install the Shortcut from `/settings/share`, share a TikTok, an Instagram reel and a recipe web page, expect the push and the badge) and the NAS steps (`docker compose up -d transcribe`, first run downloads the model; optional cookies file).
