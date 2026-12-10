# Share to Umai from the iPhone share sheet

## Intent

The owner uses an iPhone only. They find most recipes in Instagram, TikTok, Facebook and YouTube videos, and on recipe websites. They want to tap "Share -> Umai" and be done: the server turns the post into a recipe in the background, saves it and sends a notification. Often the caption has no recipe, or only the ingredients, and the rest is spoken in the video or shown as text on screen, so the video itself has to be read.

This replaces the roadmap item "PWA share target": iOS Safari does not support the Web Share Target API (WebKit bug 194593 is still open), so an installed PWA never shows in the iOS share sheet.

## Goals

- An iOS Shortcut in the share sheet sends the shared URL to Umai with one tap and returns at once.
- Supported sources: Instagram (reels and posts), TikTok, Facebook (videos and reels), YouTube (videos and shorts), and any recipe website (the existing link import).
- For videos the recipe is built from the caption, a transcript of the speech and frames from the video.
- The recipe is saved without review, marked "Ke kontrole" until it is opened, and a push notification links to it.
- Failures (no recipe in the video, private post, download blocked) end in a notification that says why. Nothing is saved.

## Non-goals

- Android Web Share Target. The owner is on iPhone only.
- A draft or review step before saving (option 2, rejected by the owner).
- Storing the video, the audio or the frames. They are deleted when the job ends.
- Importing several recipes from one post. One post = one recipe.

## Anti-goals

- The web app must not slow down while a video is processed. Heavy work runs outside the request path, one job at a time.
- A shared link must never be able to reach the home network (keep the private-host checks of `lib/import/recipe-source.ts`).
- The public share endpoint must not open the app without pairing: it accepts only a valid share token and does nothing but queue a URL.

## Constraints

- Server (the "NAS" in deploy.yml and docker-compose.yml is this machine): Dell OptiPlex 5070 SFF, i7-8700 (6 cores, 12 threads), 16 GB RAM, Ubuntu Server, Docker Compose (`docker-compose.yml` in the repo: `umai` and `cloudflared`). The app is public through a Cloudflare Tunnel.
- The Claude API takes no audio or video. Text, images and PDF only.
- Instagram and Facebook often block downloads without a logged-in session.
- `requireDevice()` rules stay: every page and action checks the device. The proxy returns 401 to non-GET requests without the cookie, so the share endpoint must be let through by the proxy and check its own token.

## Approaches

The owner picked the iOS Shortcut with a background import (option 1 of three: Shortcut posting to the server in the background, Shortcut opening the import in Safari, a "paste from clipboard" button). Safari and the home-screen app keep separate cookies on iOS, which ruled out option 2.

For the processing, three ways were weighed:

- **A) Everything in the Umai container** (`yt-dlp`, `ffmpeg`, `whisper.cpp` and the model in the image). One service, but the image grows by 1-2 GB, CI and deploy slow down and transcription loads the web process.
- **B) Umai plus a separate transcription container** (picked by the owner). Umai gets `yt-dlp` and `ffmpeg` (small static binaries), a job queue in SQLite and a worker. A ready-made Whisper server with an OpenAI-compatible API (for example `speaches`, formerly faster-whisper-server) runs as a third Compose service. The Umai image stays small, the model lives in a volume, and the service can be swapped for a paid API with the same interface.
- **C) Paid transcription API only.** Least server work, but another account, key and cost per video.

After processing, the owner picked "save at once, mark for review" over "save as draft".

## Design

### Flow

1. The Shortcut ("Sdílet do Umai", accepts URLs and text from the share sheet) takes the first URL in the input and sends `POST /api/share` with `Authorization: Bearer <share token>` and `{ "url": "..." }`. It shows "Posláno do Umai" on 202 and the error text otherwise.
2. The endpoint checks the token, validates the URL (http/https, not a private host), stores a job and answers 202. A URL already queued or processing for the same device returns 202 without a second job. (Claude's call:) a URL already imported before (any device, matched on `recipes.source_url` after normalizing: no query tracking parameters, no trailing slash) creates no job and no Claude request; the device gets a push "Už uloženo: {name}" linking to the existing recipe.
3. A worker started from `instrumentation.ts` (like the push scheduler) takes the oldest queued job, one at a time, and runs the pipeline.
4. On success the recipe is saved with `needsReview = true` and its image, and the device that owns the token gets a push "Recept uložen: {name}" linking to `/recipes/{id}`. On failure it gets "Recept se nepodařilo uložit: {reason}" linking to the share settings page.

### Pipeline

- **Classify the URL** by host: instagram.com, tiktok.com (incl. vm.tiktok.com), facebook.com / fb.watch, youtube.com / youtu.be -> video path. Anything else -> the existing `fetchRecipeSource` path, then the same Claude call as the link import.
- **Video path:**
  1. `yt-dlp` reads metadata: title, description (the caption), uploader, duration, thumbnail, subtitles. A video longer than a limit (proposed 20 min) fails with a clear message.
  2. Speech: YouTube subtitles in Czech or English (manual first, then automatic) when present. Otherwise `yt-dlp` downloads the media, `ffmpeg` extracts mono 16 kHz audio and the worker sends it to the transcription service (`TRANSCRIPTION_URL`, OpenAI-compatible `/v1/audio/transcriptions`). Without `TRANSCRIPTION_URL` this step is skipped and the recipe comes from caption and frames.
  3. Frames: `ffmpeg` takes evenly spaced frames (proposed at most 12, longest side about 1024 px, JPEG) for text shown on screen.
  4. One Claude request with the caption, the transcript and the frames, using the existing import schema and system prompt plus a short addition for videos (what each part is, that a recipe may be split across them, that frames often show amounts). The schema gets a way to say "no recipe here" (for example a nullable result or a `found` flag) so a video without a recipe fails instead of producing an invented one.
  5. The recipe image is the video thumbnail, downloaded and stored like an uploaded image.
- **Cookies:** an optional `YTDLP_COOKIES_FILE` (Netscape cookie file in the data volume) lets `yt-dlp` open Instagram and Facebook posts that need a login. Without it, those fail with "Příspěvek vyžaduje přihlášení".
- **Temporary files** live in a per-job folder under the OS temp folder and are deleted when the job ends, success or failure.

### Data

- `share_tokens`: id, device id (cascade on device revoke), token hash (SHA-256, like device tokens), created at, last used at. One active token per device; creating a new one replaces the old.
- `share_imports`: id, device id, url, status (`queued`, `processing`, `done`, `failed`), recipe id (nullable, set null on recipe delete), error text, created at, finished at. A job left in `processing` after a restart goes back to `queued` once; a second interruption fails it.
- `recipes.source_url` (nullable text, normalized URL of the shared post or page, set by the share import). Used for the duplicate check above.
- `recipes.needs_review` (boolean, default false). Set by the share import; cleared when the recipe detail is opened or the recipe is saved from the form. The home card shows a small "Ke kontrole" badge.

### Settings page

`/settings/share` (any paired device, linked from settings): explains the Shortcut step by step, creates the share token for this device and shows it once with a copy button, lists the last 10 share imports of this device with status, recipe link or error. A "Zrušit token" button revokes it. (Claude's call:) when this device has no push subscription, the page still creates the token but shows a warning that results will only appear in this list and on the home page, with the existing "turn on notifications" control.

### Compose and image

- Runner image: `ffmpeg` from Alpine packages and the `yt-dlp` musl static binary, fetched at build time (latest release, since sites change often and every deploy rebuilds the image).
- New Compose service `transcribe` (Whisper server, model `large-v3-turbo` or a smaller one if too slow, int8 on CPU, model cache in a volume, no published port). `umai` gets `TRANSCRIPTION_URL=http://transcribe:8000`.

### Testing

- Unit tests: URL classification, token create/verify/revoke, job store (dedup, restart recovery), pipeline with fake `yt-dlp`, `ffmpeg` and transcription runners, the Claude content builder, `needsReview` clearing.
- E2E (Claude's call): no bypass of the private-host check. The paths of `yt-dlp` and `ffmpeg` come from env (`YTDLP_PATH`, `FFMPEG_PATH`), so the E2E server points them at small fake scripts in `e2e/` that return a fixed caption and a tiny audio file and frames, the transcription goes to a fake endpoint, and the fake Anthropic API answers. The test posts a TikTok URL to `/api/share` with a token and waits for the recipe with the badge; it also checks that a bad token gets 401 and a repeated URL creates no second recipe. The fake binaries only exist in the E2E setup and are never copied into the production image.
- Who writes what (Claude's call, from CLAUDE.md): the roadmap item has no **(user)** mark, so Claude implements all of it.

## Left to the builder

- How the worker calls `yt-dlp` and `ffmpeg` (child processes with timeouts), exact flags, the frame count and spacing.
- The exact Whisper server image and its version pin.
- Wording of the Shortcut guide and the notifications (Czech, matching the app).
- The exact shape of the "no recipe" signal in the schema.
