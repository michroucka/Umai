# Timer Push Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a running timer ends while the app is in the background or closed, the phone shows a system notification sent by the server as a Web Push.

**Architecture:** Each paired device can store push subscriptions. The client keeps the server in step with its running timers (`syncTimerPushes`), which stores one pending push per running timer in SQLite. A loop started from `instrumentation.ts` checks every 2 s for due pushes, sends them with `web-push` and deletes them, so pending pushes survive a restart. A service worker in `public/sw.js` shows the notification; an "Upozornit i na pozadí" button next to the timers asks for permission and subscribes.

**Tech Stack:** Next.js 16 (App Router, `instrumentation.ts`), Drizzle + better-sqlite3, `web-push`, zod, Vitest (+ jsdom, Testing Library).

**Spec:** Roadmap item "Timer push notifications" in `docs/superpowers/plans/2026-11-21-umai-roadmap.md`, plus decisions from 2026-12-06: the enable button sits next to the timers (cook mode panel and dock), the scheduler is a 2 s polling loop. Reference implementation: `~/Repos/pedicure-web` (`lib/push-client.ts`, `lib/send-push.ts`, `public/sw.js`, `components/admin/push-subscribe-flow.tsx`).

## Global Constraints

- Branch `timer-push-notifications`, one PR to `main`; commit after each green task.
- The VAPID public key is read on the server at runtime (`VAPID_PUBLIC_KEY`) and passed to the client as a prop. No `NEXT_PUBLIC_` variable: the Docker image is built without `.env` (`env_file` applies only at runtime), so a build-time inlined key would be empty.
- Env variables: `VAPID_SUBJECT` (`mailto:...`), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`. Missing any of them = push is off: no button, no scheduler, no errors.
- Every server action starts with `requireDevice()`.
- Client components must not import modules that reach the database.
- The server computes the send time from `remainingMs` sent by the client (`sendAt = serverNow + remainingMs`), never from the client's clock.
- Notification copy (Czech): title `Minutka doběhla`, body `{label} · {recipe name}`, click opens `/recipes/{id}`.
- Service worker: no `fetch` handler, no caching (same reasons as pedicure-web).
- Code style: no em dashes, `->` for arrows, self-documenting names, comments only for "why".

## Review Focus

1. A timer paused or dismissed before its end must not send a push later, but a timer that finishes on its own must still send one, even when the page JS is alive and syncs the change. The sync sends only running timers and replaces the device's set, except rows already due, which stay for the scheduler (Task 1 test `keeps pushes that are already due`, Task 5 test `syncs again when a timer is paused`).
2. A browser subscription the server no longer knows (device re-paired, 410 cleanup, restored DB) or one iOS dropped silently must heal on the next app open, because the button is hidden while the browser has a subscription (Task 5 test `re-saves an existing subscription on mount`).
3. A timer ending while the app is visible must not leave a system notification on top of the in-app chime (service worker closes it, Task 4).
4. A server restart between start and end must still send the push: pending pushes live in the DB and the first tick after start sends overdue ones (Task 3 test `sends pushes that became due while the server was down`).
5. A dead subscription (404/410 from the push service) must be deleted, other errors must not stop the loop or other sends (Task 3 tests).
6. A revoked device stops getting pushes: subscriptions and pending pushes cascade on device delete (Task 1 test).
7. A device with push denied or unsupported (iOS Safari outside the home screen) sees no button and no errors (Task 6 tests).

---

### Task 1: Tables, migration and data functions

**Files:**

- Modify: `db/schema.ts`
- Create: `drizzle/0004_*.sql` (generated: `npx drizzle-kit generate`)
- Create: `lib/push/push-store.ts`, `lib/push/push-store.test.ts`

**Interfaces:**

- Produces:
  - tables `pushSubscriptions` (`push_subscriptions`: `id`, `deviceId` -> `devices.id` `onDelete: "cascade"`, `endpoint` unique, `p256dh`, `auth`, `createdAt` timestamp_ms) and `timerPushes` (`timer_pushes`: `id`, `deviceId` -> `devices.id` cascade, `timerId` int, `sendAt` timestamp_ms, `title`, `body`, `url`; unique index on `(deviceId, timerId)`).
  - `type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth: string }`
  - `type TimerPushInput = { timerId: number; sendAt: Date; title: string; body: string; url: string }`
  - `saveSubscription(deviceId: number, keys: PushSubscriptionKeys): Promise<void>` – upsert by `endpoint`; an existing endpoint moves to `deviceId`.
  - `deleteSubscription(deviceId: number, endpoint: string): Promise<void>` – only that device's row.
  - `deleteSubscriptionByEndpoint(endpoint: string): Promise<void>`
  - `listSubscriptions(deviceId: number): Promise<PushSubscriptionKeys[]>`
  - `replaceTimerPushes(deviceId: number, pushes: TimerPushInput[], now: Date): Promise<void>` – one transaction: delete the device's rows with `sendAt > now`, insert `pushes` (skip a `timerId` that still has a due row). Due rows stay because a timer that just finished drops out of the client's running list before the 2 s scheduler sends its push.
  - `takeDueTimerPushes(now: Date): Promise<(TimerPushInput & { deviceId: number })[]>` – one transaction: select rows with `sendAt <= now`, delete them, return them. Deleted before sending on purpose: a transient send failure loses that push instead of risking duplicates, which is fine for a kitchen timer.

- [ ] **Step 1: Write the failing tests** in `lib/push/push-store.test.ts` (in-memory DB as in `lib/actions/revoke-paired-device.test.ts`, devices created with `createPairingCode` + `redeemPairingCode`):
  - `saves a subscription and lists it for its device only`
  - `moves an endpoint to the device that saved it last` (save same endpoint for device A then B -> A lists none, B lists one)
  - `deleteSubscription leaves other devices' subscriptions alone`
  - `replaces the previous pushes of the device` (replace with [1,2], then [2] -> only timer 2 remains; other device's rows untouched)
  - `keeps pushes that are already due` (timer 1 due at now-1 ms, replace with [] -> `takeDueTimerPushes(now)` still returns timer 1)
  - `takes only due pushes and deletes them` (sendAt now-1 ms and now+1 s -> returns the first; a second call returns `[]`)
  - `deletes subscriptions and pending pushes when the device is revoked` (`revokeDevice` -> `listSubscriptions` `[]`, `takeDueTimerPushes(far future)` `[]`)
- [ ] **Step 2:** `npx vitest run lib/push/push-store.test.ts` -> FAIL (module missing).
- [ ] **Step 3:** Add the tables to `db/schema.ts`, run `npx drizzle-kit generate`, implement `lib/push/push-store.ts`.
- [ ] **Step 4:** `npx vitest run lib/push/push-store.test.ts` -> PASS; `npm run typecheck` -> no errors.
- [ ] **Step 5:** Commit (include the pending `AGENTS.md` change from `next dev`).

### Task 2: Server actions for subscriptions and timer sync

**Files:**

- Create: `lib/push/vapid.ts`, `lib/actions/save-push-subscription.ts`, `lib/actions/delete-push-subscription.ts`, `lib/actions/sync-timer-pushes.ts` and a `.test.ts` next to each action
- Modify: `.env.example` (three VAPID lines with a comment `# Generate: npx web-push generate-vapid-keys`)

**Interfaces:**

- Consumes: Task 1 functions.
- Produces:
  - `getVapidConfig(): { subject: string; publicKey: string; privateKey: string } | null` (null when any env var is missing or empty)
  - `savePushSubscription(input: PushSubscriptionKeys): Promise<{ error?: string }>` – zod: `endpoint` https URL max 2000, `p256dh` and `auth` 1-200 chars; invalid -> `{ error: "Neplatné přihlášení k notifikacím." }`.
  - `deletePushSubscription(endpoint: string): Promise<void>`
  - `type TimerToNotify = { id: number; label: string; recipe: { id: number; name: string }; remainingMs: number }`
  - `syncTimerPushes(timers: TimerToNotify[]): Promise<void>` – zod: at most 20 timers, `remainingMs` 0..86_400_000, label and name max 200; invalid input -> no change. Calls `replaceTimerPushes(device.id, pushes, new Date())` with `sendAt = new Date(Date.now() + remainingMs)`, title `Minutka doběhla`, body `` `${label} · ${recipe.name}` ``, url `` `/recipes/${recipe.id}` ``.

- [ ] **Step 1: Write the failing tests** (cookie mock pattern from `revoke-paired-device.test.ts`):
  - every action: `redirects to /pair without a device`
  - `savePushSubscription`: `saves a valid subscription for the current device`, `rejects an http endpoint`
  - `deletePushSubscription`: `deletes only the current device's subscription`
  - `syncTimerPushes`: `stores one push per timer with sendAt from remainingMs` (fake timers, `vi.setSystemTime`), `builds the Czech title, body and url`, `replaces the previous pushes of the device`, `ignores input with more than 20 timers`
  - `getVapidConfig`: `returns null when a key is missing` (`vi.stubEnv`)
- [ ] **Step 2:** Run the new tests -> FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the new tests -> PASS; `npm run typecheck`.
- [ ] **Step 5:** Commit.

### Task 3: Sending and the scheduler

**Files:**

- Create: `lib/push/send-push.ts`, `lib/push/push-scheduler.ts`, `lib/push/push-scheduler.test.ts`, `instrumentation.ts`
- Modify: `package.json` (`npm i web-push`, `npm i -D @types/web-push`)

**Interfaces:**

- Consumes: Task 1 (`listSubscriptions`, `deleteSubscriptionByEndpoint`, `takeDueTimerPushes`), Task 2 (`getVapidConfig`).
- Produces:
  - `type PushPayload = { title: string; body: string; url: string; tag: string }` (`tag` = `` `timer-${timerId}` ``)
  - `type SendNotification = (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<unknown>`
  - `sendPushToDevice(deviceId: number, payload: PushPayload, send: SendNotification): Promise<void>` – `Promise.allSettled` over the device's subscriptions; a `WebPushError` with status 404 or 410 deletes that endpoint; other errors `console.error`.
  - `sendDueTimerPushes(now: Date, send: SendNotification): Promise<number>` – one tick, returns the number of pushes taken.
  - `startPushScheduler(intervalMs = 2000): void` – no-op during `next build` (`process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD`, as in `db/index.ts`), when `getVapidConfig()` is null, or when already started (flag on `globalThis`, survives dev hot reload); calls `webpush.setVapidDetails` once; runs a tick every `intervalMs` (interval `.unref()`ed), skips a tick while the previous one still runs, catches and logs tick errors.
  - `instrumentation.ts`: `register()` imports `./lib/push/push-scheduler` and calls `startPushScheduler()` only when `process.env.NEXT_RUNTIME === "nodejs"`.

- [ ] **Step 1: Write the failing tests** in `lib/push/push-scheduler.test.ts` with a `vi.fn()` sender:
  - `sends each due push to every subscription of its device` (payload JSON has title, body, url, tag)
  - `does not send pushes that are not due yet`
  - `sends pushes that became due while the server was down` (sendAt 10 min in the past -> sent once)
  - `deletes a subscription the push service reports as gone` (sender rejects `new WebPushError("gone", 410, {}, "", endpoint)` -> `listSubscriptions` no longer has it)
  - `keeps sending to other subscriptions when one fails with another error` (500 on one, the other still called)
  - `startPushScheduler does nothing without VAPID keys` (`vi.stubEnv` empty, fake timers, no tick)
- [ ] **Step 2:** Run -> FAIL.
- [ ] **Step 3:** Implement; read `node_modules/next/dist/docs/01-app/02-guides/instrumentation.md` first.
- [ ] **Step 4:** Run -> PASS; `npm run typecheck && npm run build`; check `ls .next/standalone/node_modules/web-push` exists (it is reached only through a dynamic import, and the Dockerfile copies only the standalone folder; if missing, add it to `outputFileTracingIncludes` or import it statically in `push-scheduler.ts`).
- [ ] **Step 5:** Commit.

### Task 4: Service worker

**Files:**

- Create: `public/sw.js`
- Modify: `proxy.ts` (add `sw\\.js` to the matcher exclusions), `next.config.js` (`headers()`: `/sw.js` gets `Cache-Control: no-cache, no-store, must-revalidate` and `Content-Type: application/javascript; charset=utf-8`)

- [ ] **Step 1:** Write `public/sw.js` from pedicure-web's: `install` -> `skipWaiting`, `activate` -> `clients.claim`, `push` shows `showNotification(title ?? "Umai", { body, icon: "/icon-192.png", badge: "/icon-192.png", tag, renotify: true, data: { url } })` and survives a payload that is not JSON. When a window client is `visible` and `focused`, the in-app chime already rings, so the worker shows the notification (iOS revokes push permission for pushes without one) and closes it right away via `registration.getNotifications({ tag })`. `notificationclick` focuses an app window and navigates it to `url` (fallback `openWindow`, default url `/`).
- [ ] **Step 2:** Add a case to `proxy.test.ts`: `lets /sw.js through without a device cookie`.
- [ ] **Step 3:** `npm test && npm run build` -> PASS.
- [ ] **Step 4:** Commit.

### Task 5: Client: registration, sync and closing notifications

**Files:**

- Create: `lib/push/push-client.ts`, `lib/push/push-client.test.ts`, `hooks/use-timer-push-sync.ts`, `hooks/use-timer-push-sync.test.ts`
- Modify: `app/(app)/layout.tsx` (pass `pushPublicKey={getVapidConfig()?.publicKey ?? null}` to `TimersProvider`), `components/timers/timers-provider.tsx`

**Interfaces:**

- Consumes: Task 2 actions, `Timer` from `lib/timers/timer-storage.ts`.
- Produces:
  - `urlBase64ToUint8Array(base64: string): Uint8Array`
  - `isPushSupported(): boolean` – `serviceWorker` in navigator, `PushManager` and `Notification` in window.
  - `registerServiceWorker(): Promise<ServiceWorkerRegistration | null>` – registers `/sw.js`, null when unsupported or it fails.
  - `subscribeToPush(publicKey: string): Promise<void>` – waits for `navigator.serviceWorker.ready` (a fresh registration may not be active on the first tap), `pushManager.getSubscription()` or `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`, then `savePushSubscription`.
  - `healPushSubscription(publicKey: string): Promise<void>` – from pedicure-web's `push-resubscribe.tsx`: only when `Notification.permission === "granted"`; calls `subscribeToPush` (re-saves an existing subscription via the upsert, or subscribes again when iOS dropped it). Never asks for permission. Errors are logged.
  - `closeTimerNotification(timerId: number): Promise<void>` – closes notifications with tag `timer-${timerId}`.
  - `timersToNotify(timers: Timer[], now: number): TimerToNotify[]` – only `running` with `endsAt > now` (a timer restored after it ended would send a second push), `remainingMs = endsAt - now`.
  - `useTimerPushSync(timers: Timer[], enabled: boolean): void` – calls `syncTimerPushes` on mount and whenever the set of running timers or their `endsAt` changes (key from ids + endsAt, not on every render); errors are swallowed (offline -> next change retries).
  - `TimersProvider` gets an optional prop `pushPublicKey?: string | null` (default `null`, so existing tests need no change), adds `pushPublicKey` to the context value, registers the service worker and calls `healPushSubscription` once on mount when the key is set, calls `useTimerPushSync(timers, pushPublicKey !== null)`, and `removeTimer` also calls `closeTimerNotification(id)`.

- [ ] **Step 1: Write the failing tests:**
  - `push-client.test.ts`: `decodes a base64url VAPID key`, `timersToNotify keeps only running timers with their remaining time`, `remainingMs is never negative`; jsdom with stubbed `navigator.serviceWorker`, `PushManager`, `Notification` and mocked `savePushSubscription`: `re-saves an existing subscription on mount` (`healPushSubscription` with permission granted and an existing subscription -> `savePushSubscription` called with its keys, `subscribe` not called), `subscribes again when permission is granted but the subscription is gone`, `does nothing without granted permission`
  - `use-timer-push-sync.test.ts` (jsdom, `vi.mock("@/lib/actions/sync-timer-pushes")`): `syncs on mount`, `does not sync again when nothing changed`, `syncs again when a timer is paused` (payload no longer has it), `does nothing when disabled`
- [ ] **Step 2:** Run -> FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test && npm run typecheck` -> PASS (existing timer tests still green).
- [ ] **Step 5:** Commit.

### Task 6: "Upozornit i na pozadí" button

**Files:**

- Create: `components/timers/enable-push-button.tsx`, `components/timers/enable-push-button.test.tsx`
- Modify: `components/recipes/cook-timers.tsx` (button next to the add-timer button), `components/timers/timer-dock.tsx` (button after the chips, only while there is at least one timer)

**Interfaces:**

- Consumes: `pushPublicKey` from `useTimers()`, `isPushSupported`, `subscribeToPush` (Task 5).
- Produces: `EnablePushButton({ className?: string })`.

Behaviour: renders nothing when `pushPublicKey` is null, push is unsupported, `Notification.permission === "denied"`, or a subscription already exists (`pushManager.getSubscription()`). On click: `Notification.requestPermission()`; not `granted` -> hide; `granted` -> `subscribeToPush`, then hide. Failure shows `Upozornění se nepovedlo zapnout.` (with `role="alert"`). Icon `IconBell` from Tabler, accessible name `Upozornit i na pozadí`, style of the existing timer controls (look at `countdown-chip.tsx`).

- [ ] **Step 1: Write the failing tests** (jsdom, stub `navigator.serviceWorker`, `window.PushManager`, `window.Notification`):
  - `is hidden without a VAPID key`
  - `is hidden when push is unsupported`
  - `is hidden when notifications are denied`
  - `is hidden when the browser is already subscribed`
  - `subscribes and hides after permission is granted`
  - `shows an error when subscribing fails`
- [ ] **Step 2:** Run -> FAIL.
- [ ] **Step 3:** Implement and place in both components.
- [ ] **Step 4:** `npm run format && npm run lint && npm run typecheck && npm test && npm run build` -> all green; `npm run test:e2e` -> green.
- [ ] **Step 5:** Commit.

### Task 7: Docs, roadmap and PR

- [ ] **Step 1:** `CLAUDE.md`: short architecture note (push tables, `syncTimerPushes`, scheduler in `instrumentation.ts`, VAPID env at runtime). Roadmap: tick the item.
- [ ] **Step 2:** Manual check in dev (`next dev --experimental-https`, keys in `.env.local`): enable, start a 1 min timer, switch tab/app -> notification after ~1 min; pause -> none; dismiss -> notification closes.
- [ ] **Step 3:** Commit, push, open PR with manual test steps incl. the NAS step: generate keys (`npx web-push generate-vapid-keys`), add `VAPID_SUBJECT=<REPLACE_ME>`, `VAPID_PUBLIC_KEY=<REPLACE_ME>`, `VAPID_PRIVATE_KEY=<REPLACE_ME>` to the NAS `.env` before merging; on iPhone only from the home-screen app.
