# Umai roadmap

Agreed order: CI -> tests -> device pairing (auth) -> UI redesign -> E2E tests.

## How we work

From 2026-12-05 (sections 7 and 8 and the feature list), to finish the plan faster:

- Claude does most of the work, using subagents, and reviews their output before each commit.
- The user writes only the items marked **(user)**: a few small pieces picked for what they teach in React and Next.js. For each one Claude writes the tests and a skeleton (signatures, `throw new Error("Not implemented")`, no logic), then reviews. Mentor rules apply to these pieces only: help escalates per concrete thing (1st ask = point the way, 2nd = more detailed guidance, 3rd+ = offer to show only the stuck part); code without asking only on an explicit "napiš mi to".
- Tests verified against a reference implementation kept outside the repo (scratchpad), never written into the project.
- Commit after each green step on the feature branch; one PR per feature from current `main`.

## 1. CI and deploy

- [x] `ci.yml`: format, lint, typecheck, test, build on PRs (required check name: "Lint, typecheck, test, build")
- [x] `deploy.yml`: every push to `main` runs CI, then deploys to the NAS
- [x] Dependabot, Prettier

## 2. Unit tests

- [x] Vitest, tests for `lib/utils.ts` and the recipe import (`lib/import/recipe-source.ts`)

## 3. Device pairing (branch `device-pairing`)

Remote access for the family without accounts: each browser is paired once with a one-time code and keeps a 400-day sliding cookie.

- [x] Tables `devices`, `pairing_codes` + migration `0003`
- [x] `lib/auth/devices.ts`: create/redeem codes (SHA-256 hashes, 15 min, single use), find/list/revoke devices
- [x] `lib/auth/session.ts`: cookie (`httpOnly`, `secure`, `lax`, 400 days), `getCurrentDevice`, `requireDevice`, `requireAdmin`
- [x] `lib/actions/pair-device.ts` + `lib/auth/pairing-limit.ts` (global lockout: 10 failed codes / 15 min)
- [x] `/pair` page + `components/devices/pair-form.tsx` (device name prefilled from User-Agent, OTP input auto-submits, shake on invalid code)
- [x] `scripts/create-pairing-code.mjs` (`docker compose exec umai node scripts/create-pairing-code.mjs --admin`)
- [x] `proxy.ts`: optimistic cookie check, redirect to `/pair?next=...`, 401 for other methods, renews the cookie
- [x] `requireDevice()` at the top of every server action in `lib/actions/*` and in `app/uploads/[filename]/route.ts` (proxy alone is not enough: Next docs say server functions must check auth themselves); uploads route rejects paths outside `public/uploads`, `saveImage` moved to `lib/recipes/` so it is no longer a public action
- [x] Devices page in settings (admin only): list devices, revoke, create a pairing code; an admin must not revoke their own device or the last admin
  - [x] `revokePairedDevice` action + `findDeviceById`
  - [x] `createDevicePairingCode` action
  - [x] `/settings/devices` page
- [x] PR `device-pairing` -> `main` with manual test steps; after deploy create the first admin code on the NAS

Notes:

- Client components must not import modules that reach the database (`lib/auth/devices.ts`, `session.ts`); shared constants live in DB-free modules like `lib/auth/device-name.ts`. Tests run in Node and don't catch this, `npm run build` does.
- The cookie is always `secure`: home access goes through nginx with HTTPS on a custom domain. Dev on `localhost` works; testing on a phone in dev needs `next dev --experimental-https`.

## 4. Dependency security (branch from `main`, before public access)

Claude does this one (package updates count as setup), after device pairing is finished.

GitHub reported 105 open Dependabot alerts on `main` (2026-11-22): 6 critical, 35 high, 55 moderate, 9 low.

- [x] `next` 16.2.9 -> latest 16.4.x (>= 16.4.5): 5 critical RCEs, incl. two in the Image Optimization API (`/_next/image` is outside the proxy matcher, so reachable without pairing) and one in `use cache`
- [x] `zod` 4.4.3 -> >= 4.6.6 (memory exhaustion on oversized collections; used for the AI import output)
- [x] Transitive alerts: mostly dev-only via the `shadcn` CLI (`hono`, `@modelcontextprotocol/sdk`, `express`/`proxy-addr`, `undici`); `npm update`, then check `npm audit` and the remaining alerts one by one
  - `npm audit --omit=dev` is clean. 8 moderate dev-only findings remain, accepted: `drizzle-kit` -> `@esbuild-kit` -> old `esbuild` (dev server CORS; drizzle-kit never starts the esbuild dev server) and `shadcn` -> `ts-morph` -> `minimatch` (ReDoS on untrusted glob patterns; the CLI only sees our own). Both parents are on their latest version and `npm audit fix --force` would downgrade them to ancient majors. Revisit when they release fixes.
- [x] Find out why Dependabot opened no PRs yet (weekly grouped updates, security updates enabled)
  - Every run failed: the merged branch `dependabot` blocked `dependabot/...` refs. Merged branches deleted 2026-11-23, the repo now deletes head branches on merge.

## 5. Production safety (before public access)

Goal: a bad deploy or migration must never lose recipes, and anything CI can catch must not first show up on the NAS. Claude does the CI, deploy and backup parts (setup) and writes the tests; bugs the tests find are fixed by the user.

Backups:

- [x] Nightly off-site backup, like `pedicure-db-backup`: private repo `umai-db-backup` with its own self-hosted runner on the NAS (artifacts of the public Umai repo are downloadable by any GitHub user). Workflow: SQLite `.backup` of `data/umai.db` (a plain `cp` is not consistent with WAL) + tar of `uploads/`, `gpg --symmetric` AES-256 with a secret passphrase that also lives in the password manager, artifact kept 14 days (30 x 18 MB would exceed the 500 MB artifact limit of GitHub Free). README with restore steps; restore verified once by hand.
  - Done 2026-11-24 in `michroucka/umai-db-backup` (runner `umai-db-backup` on the NAS, 1:15 UTC). Restore verified: the first backup decrypted and opened with all 25 recipes.
- [x] Backup before every deploy in `deploy.yml`: SQLite `.backup` next to the data, keep the last 10. Migrations run on container start, so this is the restore point for a broken migration.

Deploy:

- [x] `Dockerfile`: `npm ci` instead of `npm install`, so the image has exactly the versions CI tested
- [x] Rollback: tag the running image before the build; after `up --wait` run a smoke test (`/pair` returns 200); on failure restore the previous image and the pre-deploy DB backup
- [x] CI builds the Docker image on PRs and starts it with an empty DB (catches a missing `COPY` before the NAS does)

CI:

- [x] Migration drift: `drizzle-kit generate` in CI must not produce a new file, plus `drizzle-kit check`
- [x] Weekly scheduled `npm audit --omit=dev --audit-level=high` (not on every PR, so an unrelated advisory doesn't turn a PR red)
- [x] Coverage report (`vitest --coverage`), no thresholds yet, to see what is untested

Tests:

- [x] Recipe actions: `create-recipe`, `update-recipe` (editing must not silently drop ingredients or steps), `delete-recipe`, `get-recipe-details`
- [x] Portion scaling: `components/recipes/scalable-text.tsx`, `components/recipes/ingredients.tsx` and the portions control in `components/recipes/recipe.tsx` (`parseScalable` and `formatAmount` were already covered in `lib/utils.test.ts`)
- [x] Smoke E2E with Playwright in CI before the redesign rewrites the UI: pair -> create a recipe -> open it -> change portions -> delete. The full suite stays in section 8.

## 6. Public access

- [x] Cloudflare Tunnel (`cloudflared` in `docker-compose.yml`), no Cloudflare Access; the app's pairing is the gate
- [x] Spending limit for the Anthropic API key in the Anthropic Console

## 7. UI redesign

Concept C "Knihovna + kuchyně", mobile-first and built for cooking at the stove, with tablet and desktop layouts too. Clickable mockups: phone https://claude.ai/artifact/JKMw61zUFMBETBAKBMjymY, responsive (phone / tablet / desktop switcher) https://claude.ai/artifact/VnupdyPPHuhCPtUe9FRZMq

Breakpoints are the Tailwind defaults (the mockup switches at 700/1000px, close enough): phone below `md` 768px (floating tab bar at the bottom), tablet from `md` (narrow rail on the left with icon and label, content in one centered column), desktop from `lg` 1024px (sidebar with logo, Recepty / Nákup / Přidat / Nastavení). Write mobile styles first and add `md:`/`lg:` variants on top; the current `xl:` desktop variants get replaced, not kept.

Routes: the app pages live in the route group `app/(app)/` whose layout holds the navigation; `/pair` (and later cook mode) stays outside. The shopping list is `/shopping`.

Branding (`~/Repos/graphic-design/recepty/kit`): ink #1E211F, slate #2A302C, rice #F4F1EA, light nori #94BFA2, yuzu #E8B931, nori #2F4A3A; DM Serif Display + DM Sans; dark only; smooth animations and transitions.

This look was replaced on 2026-12-29 (PR #101); the current one is described in the "Look" section of `CLAUDE.md`.

Screens, one branch and PR each, in this order. Each rebuilds existing functionality in the new look; new features stay in the list below. Fix the a11y bugs below in the screen that rewrites the component.

- [x] Design tokens from the mockup in `app/globals.css` (`ink-deep`, `slate-hi`, `line`, `rice-dim`, `yuzu-soft`, `danger`, `ease-smooth`, `ease-spring`, `rounded-card`, `shadow-photo`, `animate-rise`, `animate-pop`, reduced motion)
- [x] Shell (branch `redesign-shell`): navigation that is a floating tab bar Recepty / Nákup / Přidat on phones, a rail on tablets and a sidebar with Nastavení on desktop (Nákup is a placeholder page until the shopping list); settings from the home header on phones; admin-only link to devices; screen transitions
- [x] Home: greeting, search, recipe grid with cards as links (2 columns on phones, auto-fill on wider screens), empty state. "Co dneska?" and filter chips come later on their own branches (see features below); on desktop search and "Co dneska?" sit side by side
- [x] Detail (branch `redesign-detail`): phones and tablets in one column (photo, title, portions, ingredients, steps, sticky "Vařit"); desktop in two columns with photo, portions and ingredients on the left (sticky, scrolls on its own) and title, steps and "Vařit" on the right; edit and delete. Decided: favorites, tags, unit switch, journal, "Přidat do nákupu" and ingredient check-off stay out (features below); "Vařit" opens the existing `fullScreenMode` until cook mode; edit and delete live in a "…" menu in the photo bar; portions are a -/+ stepper only, no text field (whole numbers, fixes the two portions-field bugs below)
  - [x] Split `components/recipes/recipe.tsx`: `Recipe` keeps the shared state (portions, cook mode on/off) and switches between the detail view and the current fullscreen view
  - [x] Hero photo with the bar (back, "…" menu with Upravit / Smazat, delete confirmation dialog)
  - [x] Title and meta (time, number of ingredients)
  - [x] Portions panel with the stepper (accessible names on -/+, clamped 1-99)
  - [x] Ingredients list in the new look
  - [x] Steps list with serif yuzu numbers
  - [x] Sticky "Vařit" bar
  - [x] Layout: one column below `lg` (`contents` + `order`), two-column grid with a sticky aside from `lg`; tablet width `max-w-[760px]`
  - [x] **(user)** Recipe not found state in the new look: `notFound()` from `next/navigation` and a `not-found.tsx` for the recipe route
  - [x] Tests and the E2E smoke test still pass (portions stepper instead of the field)
- [x] Cook mode: replaces `fullScreenMode` in `components/recipes/recipe.tsx`; step progress, swipe between steps, large text, timer (**(user)**: a `useCountdown` hook with `useEffect`, `setInterval` and cleanup), "hotovo" screen; from `lg` the step is on the left and "V tomto kroku" plus all ingredients with check-off on the right, arrow keys switch steps
  - [x] Full-screen cook mode (`components/recipes/cook-mode.tsx`, a Radix dialog over the detail, which stays mounted) with step progress, large text, step buttons and a polite "Krok N z M" announcement
  - [x] Swipe between steps and arrow keys (ignored with modifiers, in text fields and while a sheet is open); reduced motion via `MotionConfig`
  - [x] "Hotovo" screen with the 旨 glyph from the logo and "Zpět na recept"; rating, note and journal stay with the cooking journal feature
  - [x] "V tomto kroku": guessed from the step text by Czech word stems (`lib/recipes/step-ingredients.ts`) until steps carry their own ingredients (feature "Ingredients shown per step"); all ingredients with check-off in a sheet below `lg` and in a right column from `lg`
  - [x] Timer UI (`cook-timers.tsx`, `countdown-chip.tsx`): presets and a custom number of minutes, several timers at once, pause, cancel, alarm sound and a spoken finish; timers live in cook mode and end when it closes (docking outside cook mode comes with "Tap-to-start timers in steps")
  - [x] Old `recipe-fullscreen.tsx`, `timer.tsx` and `ingredients.tsx` removed
  - [x] **(user)** `hooks/use-countdown.ts`: make the 11 tests in `hooks/use-countdown.test.ts` pass
- [x] Cook mode timer alarm: a nicer, louder kitchen chime (synthesized with the Web Audio API instead of `/alarm.mp3`), on the cook mode branch
- [x] Timers outside cook mode (own branch after cook mode): running timers move into a provider in the `app/(app)/` layout, dock above the tab bar on phones and bottom right on wider screens, and are saved in `localStorage` (end time) so they survive leaving cook mode, navigation and a killed app. **(user)**: extend `useCountdown` so it can resume from a saved end time
  - [x] `TimersProvider` in the `app/(app)/` layout owns the timer list and the alarm; the list is saved to `localStorage` under one versioned key, validated on read
  - [x] Dock: above the floating tab bar (and the "Vařit" bar on the detail) on phones, bottom right from `md`; hidden while cook mode shows the timers
  - [x] **(user)** `useCountdown(durationMs, saved)` resumes from a saved snapshot and exposes `snapshot`
- [x] Timer push notifications (own branch): when the app is in the background, the server sends a Web Push at the end time (VAPID keys, push subscriptions per device, a service worker, a scheduler on the NAS that survives restarts). On iOS this works only for the app added to the home screen. Reuse what pedicure-web does for push
- [x] Add and edit (branch `redesign-add-edit`): recipe form and import; desktop adds a tips column next to the form. **(user)**: the `htmlFor` bug below, with `useId`. Decided: import first like the mockup (`/recipes/new` shows Odkaz / Text import and a "Ručně" button; a finished import or "Ručně" shows the form, prefilled after an import, for review before saving); edit goes straight to the form; "Fotka" waits for the "Import from a photo" feature; the tips column holds input tips (which links and texts import well; scalable `{500 g}` amounts and units in the form), no share tip until the PWA share target; the description field stays until its own removal PR
  - [x] Add page: header "Nový recept / Přidat" with "Ručně", Odkaz / Text switch, link field with a source badge, text field, optional instructions, "Importovat" with pending and error states; switches to the form after an import or "Ručně"
  - [x] Form layout: one readable column (`max-w-[760px]`) on every width instead of the `xl` three-column grid; sections Základ (photo, name, description, time, portions), Ingredience, Postup in the new look
  - [x] Ingredient rows in the new look; reorder and delete buttons get accessible names
  - [x] Steps in the new look (serif yuzu numbers); add and delete buttons get accessible names
  - [x] Photo field in the new look
  - [x] Sticky Zrušit / Uložit bar (above the tab bar on phones), pending state while saving
  - [x] Edit page in the new look with the same form
  - [x] Tips column from `xl` (sticky, right of the import and of the form; at `lg` the form column would be under 300px)
  - [x] **(user)** Link ingredient and step labels to their inputs with `useId` (the `htmlFor` bug below)
  - [x] Tests and the E2E smoke test still pass (the smoke test now clicks "Ručně")
- [x] Settings, devices, pairing: one readable column on every width; on desktop settings is a sidebar item (branch `redesign-settings`). The devices page is the settings page: groups "Spárovaná zařízení" and "Nové zařízení" like the mockup, a back button on phones; `/pair` gets the logo, a heading and a short explanation

Dialogs and toasts by width: bottom sheet and bottom toast on phones; centered dialog and top-right toast from `md`. Running timers dock above the tab bar on phones and to the bottom right on wider screens.

Found by the tests in section 5, left for the redesign:

- [x] Portion minus/plus buttons in `components/recipes/recipe.tsx` are icon-only and have no accessible name
- [x] Clearing the portions field jumps to 1 (`Number("")` is 0, then clamped), so typing 6 after Backspace gives 16
- [x] The portions field accepts decimals ("2.5"); decide whether only whole portions are allowed
- [x] The delete recipe button is icon-only and has no accessible name (`components/recipes/recipe.tsx`)
- [x] iOS/iPadOS 26+ blurs the top ~40pt of the installed web app ("scroll edge effect"), over whatever sits under the status bar. Fixed in pedicure-web PR #43 (commits `1299366`, `4c3385c`, `7830445`): WebKit skips the blur when an opaque, full-width sticky element touches the top edge, so the layout gets a `sticky top-0` strip in the background colour with `pt-[env(safe-area-inset-top)]`, the document scrolls (not an inner `main`), and sticky headers sit below the strip. pedicure-web also switched `viewportFit` to `"auto"`; Umai uses `"cover"` in `app/layout.tsx`, so check both on a device. Own branch from `main` after cook mode
- [x] Ingredient and step labels are not linked to their inputs: `FieldLabel htmlFor` points to `ingredients.0.name` etc., but the inputs have no `id` (name, amount, note, minutes, step text; `components/recipes/recipe-ingredients-field.tsx`)
- [x] The recipe card on the home page is not a link, so a recipe cannot be opened in a new tab (check keyboard access too)

Features to add:

- [x] Link to `/settings/devices` for admins (the navbar lives in the layout and does not know the current device yet; part of the shell)
- [x] Switch icons from Lucide to Tabler (`@tabler/icons-react`, `iconLibrary` in `components.json`, replace `lucide-react` imports incl. `components/ui`)
- [x] Tags and filters (tags in the recipe form and AI import, tag chips filter the home page via `?tag=`)
- [x] Favorites and recently cooked. **(user)**: the favorite toggle with a server action and `useOptimistic`
- [x] "Co dneska?" (what to cook today)
- [x] Search by ingredient: the home search matches recipe names and ingredient names; every word of the query has to match one of them
- [x] Ingredients shown per step: in cook mode (each step lists the ingredients it mentions); the recipe detail keeps the full list
- [x] Tap-to-start timers in steps (times in cook mode steps are buttons)
  - [x] Manual timer in half minutes, hold +/− to move faster
- [x] Unit conversion
  - [x] kg/l both ways and quarter fractions; spoon and cup popover from a built-in ingredient table
- [x] Ingredient check-off in the recipe detail (left out of the detail redesign; cook mode already has it)
- [x] Shopping list
- [x] Cooking journal: reduced to cook notes ("Poznámka na příště" on the done screen, listed in the detail); ratings and a history page dropped
- [x] AI recipe upgrade: improve an existing recipe with AI, e.g. mark the amounts in its steps as scalable `{500 g}` text so they follow the portions (recipes created before scalable text have plain numbers). Shows the proposed changes for review before saving; reuses the AI import setup
- [x] Ingredient amount ranges ("10–12 ks", own branch and PR): a nullable `amountMax` column plus a migration, the recipe form field, display and scaling in the detail, cook mode and shopping list (summing ranges), the import schema and a prompt rule.
- [x] Import from a photo
- [x] Share to Umai: an iOS Shortcut posts a shared link (web, YouTube, TikTok, Instagram, Facebook) to `/api/share`, which imports it in the background and notifies by push. iOS has no Web Share Target for PWAs, so the planned PWA share target (`method: "GET"`) could not work there.
- [x] JSON backup: download all recipes (with ingredients, steps, tags, cooks; photos only by file name) as JSON on `/settings/backup` (admin), restore merges (skips recipes with the same `sourceUrl` or name)
- [x] Recipe source link (own branch and PR): the in-app URL import keeps `sourceUrl` (hidden form field -> `createRecipe`); the detail shows a chip with an icon and the source name (Instagram, YouTube, TikTok, Facebook, or the web domain) that opens the link in a new tab; the edit form can change or clear it
- [x] Volba řazení receptů na domovské stránce (podle názvu, nejnovější, naposledy vařené), pamatovaná pro každé zařízení.
- [x] Remove the recipe description everywhere (own branch and PR): recipe form, `create-recipe` and `update-recipe` incl. their tests, AI import (`lib/actions/import-recipe.ts`), seed script, and a migration that drops the `description` column from `db/schema.ts`. The detail stopped showing it in the redesign.

## 8. E2E tests

- [x] Playwright in CI (pairing flow, recipe CRUD, import); the import uses a fake Anthropic API. Found: pages only checked the cookie exists, so a revoked device could still read recipes; the recipe pages now call `requireDevice()`
