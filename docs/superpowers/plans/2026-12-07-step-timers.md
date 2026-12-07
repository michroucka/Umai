# Tap-to-start Timers in Steps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Times written in a step ("duš 15 min") are buttons in cook mode that start a timer at once; the manual timer moves in 30 s steps and speeds up while held.

**Architecture:** A pure parser in `lib/timers/` splits plain step text into text and time parts; cook mode renders the step through a new `CookStepText` that combines it with the existing `{…}` scalable amounts, and each time part is a `StepTimeButton` that calls `useTimers().addTimer`. Timers get an optional `source` key so a second tap on a running step time adds nothing. The manual picker keeps its value in seconds; pure step math plus a small hold-to-repeat hook drive the +/− buttons.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind v4, Vitest + Testing Library (jsdom), `@tabler/icons-react`, zod.

**Spec:** `docs/superpowers/specs/2026-12-07-step-timers-design.md`

## Global Constraints

- Branch `step-timers`, one commit per task, no Co-Authored-By trailer.
- No em dash (U+2014) and no `U+2192` anywhere (code, comments, copy, commits); use `–` or `-` and `->`.
- Self-documenting names; comments only for the "why".
- Code style of the repo: 4-space indent, Prettier (`npm run format`).
- Tappable times only in cook mode; the recipe detail page (`recipe-step-list.tsx`) stays plain text.
- Manual timer range: 30 s to 180 min; tap step 30 s.
- Hold repeat: first repeat after 400 ms, then every 150 ms; repeats 1-4 move 1 min, repeats 5-10 move 5 min, later ones 10 min; with a bigger step the value snaps to that step's multiple (7:30 + 5 min -> 10:00).
- Step timer label: `Krok {n} · {duration}`, e.g. `Krok 3 · 15 min`.

## Review Focus

- A step time inside a `{…}` scalable amount (old recipes, `{10 min}`) must stay a scaled amount, never a button. -> Task 2 test "leaves times inside scalable braces alone".
- The letter `s` / `h` glued to a word ("5 hrnků", "3 sklenice", "hodně") must not become a time. -> Task 1 tests.
- After a hold, the `click` that the browser fires on release must not add an extra 30 s. -> Task 3 test "a hold does not add a tap step on release".
- A finished (rung) step timer must not block a new tap on the same time; only a running or paused one does. -> Task 2 test.
- Timers saved in `localStorage` before this change (no `source`) must still load. -> Task 2 test in `timer-storage.test.ts`.

---

### Task 1: Duration formatting and the step time parser

**Files:**

- Create: `lib/timers/durations.ts`, `lib/timers/durations.test.ts`
- Create: `lib/timers/step-times.ts`, `lib/timers/step-times.test.ts`
- Modify: `components/recipes/countdown-chip.tsx` (import `formatClock` from `lib/timers/durations.ts`, delete the local copy)

**Interfaces:**

- Produces:
  - `formatClock(ms: number): string` – moved unchanged from `countdown-chip.tsx` (`5:00`, `1:05:00`).
  - `formatDurationLabel(ms: number): string` – `"15 min"`, `"6 min 30 s"`, `"30 s"`, `"2 h"`, `"1 h 30 min"`, `"1 h 5 min 30 s"`; zero parts are left out.
  - `type StepTextPart = { type: "text"; value: string } | { type: "time"; value: string; durationMs: number }`
  - `splitStepTimes(text: string): StepTextPart[]` – `value` of a time part is the original text it covers; adjacent parts concatenated give back `text`; no empty text parts.

- [x] **Step 1: Write the failing tests**

`durations.test.ts`: `formatClock(300_000) === "5:00"`, `formatClock(3_900_000) === "1:05:00"`, `formatClock(1) === "0:01"`; `formatDurationLabel` for 900_000 / 390_000 / 30_000 / 7_200_000 / 5_400_000 / 3_930_000 -> the six strings above.

`step-times.test.ts`, helper `times(text) = splitStepTimes(text).filter(p => p.type === "time")`:

- `"Duš 15 min."` -> parts `[{text:"Duš "},{time:"15 min",900_000},{text:"."}]`
- units: `"15 minut"`, `"1 minutu"`, `"3 minuty"`, `"2 h"`, `"2 hod"`, `"1 hodinu"`, `"2 hodiny"`, `"30 s"`, `"30 sek"`, `"90 sekund"`, `"15min"`, `"15 MIN"` each give one time with the right ms
- decimals: `"2,5 h"` and `"2.5 h"` -> 9_000_000
- compound: `"Vejce vař 6 min 30 s, zchlaď"` -> one time `"6 min 30 s"`, 390_000; `"1 h 30 min"` -> 5_400_000
- range: `"10–12 min"` and `"10 - 12 min"` -> one time covering the whole range, 600_000
- no match: `"5 hrnků"`, `"3 sklenice"`, `"hodně soli"`, `"200 °C"`, `"Krok 15"`, `"min"` alone -> `times(...)` is empty
- several: `"Peč 5 min, obrať a peč dalších 5 min."` -> two times
- round trip: for each input above, `parts.map(p => p.value).join("") === input`

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run lib/timers/durations.test.ts lib/timers/step-times.test.ts`
Expected: FAIL, modules not found.

- [x] **Step 3: Implement `durations.ts` and `step-times.ts`; switch `countdown-chip.tsx` to the shared `formatClock`**

One regex with the `u` flag. A chunk is `number (range)? \s* unit`, number `\d+(?:[.,]\d+)?`, range `\s*[–-]\s*number` (the duration uses the first number), unit alternatives longest first: `hodin[auy]?|hod|h|minut[auy]?|min|sekund[auy]?|sek|s`, guarded by `(?<![\p{L}\d])` before and `(?!\p{L})` after. A time is one chunk followed by up to two more chunks (no range) separated by whitespace, each with a smaller unit than the one before (h > min > s); a chunk that is not smaller ends the time.

- [x] **Step 4: Run the tests and verify they pass**

Run: `npx vitest run lib/timers components/recipes/cook-timers.test.tsx`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add lib/timers/durations.ts lib/timers/durations.test.ts lib/timers/step-times.ts lib/timers/step-times.test.ts components/recipes/countdown-chip.tsx
git commit -m "Find times in step text and format durations"
```

### Task 2: Tappable times in cook mode

**Files:**

- Modify: `lib/timers/timer-storage.ts` (`source: z.string().optional()` in `timerSchema`), `lib/timers/timer-storage.test.ts`
- Modify: `components/timers/timers-provider.tsx` (`NewTimer` adds `"source"`, stored as given)
- Create: `components/recipes/cook-step-text.tsx`, `components/recipes/step-time-button.tsx`, `components/recipes/cook-step-text.test.tsx`
- Modify: `components/recipes/cook-step.tsx` (render `CookStepText` instead of `ScalableText`; new prop `recipe`), `components/recipes/cook-mode.tsx:197-202` (pass `recipe={{ id: recipe.id, name: recipe.name }}`)

**Interfaces:**

- Consumes: `splitStepTimes`, `formatDurationLabel` (Task 1); `parseScalable`, `formatAmount` from `lib/utils.ts`; `useTimers`; `unlockAlarmChime`.
- Produces:
  - `Timer.source?: string`, `NewTimer = Pick<Timer, "durationMs" | "label" | "recipe" | "source">`
  - `stepTimerSource(stepId: number, durationMs: number): string` (exported from `step-time-button.tsx`), value `` `step:${stepId}:${durationMs}` ``
  - `CookStepText({ text, factor, stepId, stepNumber, recipe }: { text: string; factor: number; stepId: number; stepNumber: number; recipe: { id: number; name: string } })`
  - `StepTimeButton({ text, durationMs, stepId, stepNumber, recipe })`

- [x] **Step 1: Write the failing tests**

`timer-storage.test.ts`: "loads timers saved without a source" (stored JSON without `source` reads back with `source` undefined); "keeps the source" (round trip).

`cook-step-text.test.tsx` (jsdom, render inside `TimersProvider`, mock `useCountdown` like `cook-timers.test.tsx` and render `CookTimers` next to it to see chips, or read `localStorage` `umai.timers`):

- "shows a time as a button and starts its timer on tap": text `"Duš 15 min."`, stepNumber 3 -> button name `Spustit časovač 15 min`; after click a timer exists with `durationMs` 900_000, `label` `"Krok 3 · 15 min"`, `source` `stepTimerSource(stepId, 900_000)`.
- "starts the shorter time of a range": `"Vař 10–12 min"` -> 600_000, label `"Krok 1 · 10 min"`.
- "does not start a second timer while the first runs": click twice -> one timer; the button then has `aria-pressed="true"` and name `Časovač 15 min běží`.
- "lets the same time start again after its timer finished": stored timer with that source and snapshot `{ status: "finished" }` -> click adds a new timer.
- "scales amounts and leaves times inside scalable braces alone": text `"Přidej {200 g} mouky a vař {10 min}."`, factor 2 -> text `400 g` shown, `20 min` shown as plain text, no time button.

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run lib/timers/timer-storage.test.ts components/recipes/cook-step-text.test.tsx`
Expected: FAIL.

- [x] **Step 3: Implement**

`CookStepText`: `parseScalable(text)`; amount segments render exactly like `ScalableText` does (semibold scaled amount); text segments go through `splitStepTimes`, time parts become `StepTimeButton`. `StepTimeButton` (`"use client"`): label `` `Krok ${stepNumber} · ${formatDurationLabel(durationMs)}` ``; active = some timer with the same `source` whose `snapshot.status !== "finished"`; on click when not active: `unlockAlarmChime()` then `addTimer`. Look: inline button, semibold, `text-yuzu`-colored underline (`underline decoration-yuzu decoration-2 underline-offset-4`), `IconAlarm` at `size-[.8em]` before the text, active state `text-yuzu`. Keep it inline so the step text wraps normally.

- [x] **Step 4: Run the tests and verify they pass**

Run: `npx vitest run components lib`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add lib/timers/timer-storage.ts lib/timers/timer-storage.test.ts components/timers/timers-provider.tsx components/recipes/cook-step-text.tsx components/recipes/cook-step-text.test.tsx components/recipes/step-time-button.tsx components/recipes/cook-step.tsx components/recipes/cook-mode.tsx
git commit -m "Start a timer by tapping a time in a cook mode step"
```

### Task 3: Manual timer in 30 s steps with hold-to-repeat

**Files:**

- Create: `lib/timers/custom-duration.ts`, `lib/timers/custom-duration.test.ts`
- Create: `hooks/use-hold-repeat.ts`
- Modify: `components/recipes/cook-timers.tsx`, `components/recipes/cook-timers.test.tsx`

**Interfaces:**

- Consumes: `formatClock`, `formatDurationLabel` (Task 1).
- Produces:
  - `MIN_CUSTOM_SECONDS = 30`, `MAX_CUSTOM_SECONDS = 10_800`, `TAP_STEP_SECONDS = 30`
  - `holdStepSeconds(repeatIndex: number): number` – index 0-3 -> 60, 4-9 -> 300, 10+ -> 600
  - `stepCustomSeconds(current: number, direction: 1 | -1, stepSeconds: number): number` – up: `floor(current/step)*step + step`; down: `ceil(current/step)*step - step`; clamped to the range
  - `useHoldRepeat(onRepeat: (repeatIndex: number) => void, onTap: () => void, disabled: boolean)` returning props for a button: `onPointerDown`, `onPointerUp`, `onPointerLeave`, `onPointerCancel`, `onClick`, `onContextMenu` (prevent the long-press menu)

- [x] **Step 1: Write the failing tests**

`custom-duration.test.ts`: `holdStepSeconds` at 0, 3, 4, 9, 10, 50; `stepCustomSeconds(390, 1, 30) === 420`, `(390, 1, 300) === 600`, `(390, -1, 300) === 300`, `(390, 1, 60) === 420`, `(30, -1, 30) === 30`, `(10_700, 1, 600) === 10_800`.

`cook-timers.test.tsx` (update "starts a custom number of minutes" and add):

- buttons are named `Přidat čas` / `Ubrat čas`; the value shows `5:00` by default; one tap on `Přidat čas` -> `5:30`; `Spustit` starts 330_000 with label `5 min 30 s`.
- `Ubrat čas` is disabled at `0:30`; `Přidat čas` is disabled at the maximum, shown as `3:00:00`.
- hold (fake timers, `fireEvent.pointerDown`, advance 400 ms then 150 ms steps, `fireEvent.pointerUp`): from `5:00`, after 400 ms -> `6:00`; 3 more repeats -> `9:00`; next repeat (5 min) -> `10:00`.
- "a hold does not add a tap step on release": pointerDown, advance 400 ms, pointerUp, then `fireEvent.click` -> value stays `6:00`.
- keyboard: focus `Přidat čas`, press Enter -> `5:30`.

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run lib/timers/custom-duration.test.ts components/recipes/cook-timers.test.tsx`
Expected: FAIL.

- [x] **Step 3: Implement**

Custom value state in seconds (default 300). Presets keep `${minutes} min` labels; custom start uses `formatDurationLabel`. The `<output>` shows `formatClock(seconds * 1000)` with no "min" caption. `useHoldRepeat`: pointerdown starts a 400 ms timeout, then an interval of 150 ms calling `onRepeat(index++)` (the first repeat fires at 400 ms with index 0); pointerup/leave/cancel clears both; a ref remembers that a repeat fired so the following `onClick` is swallowed once; `onClick` without a hold calls `onTap` (this also covers Enter/Space). Stop repeating when `disabled` turns true (clear in an effect).

- [x] **Step 4: Run the tests and verify they pass**

Run: `npx vitest run components lib hooks`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add lib/timers/custom-duration.ts lib/timers/custom-duration.test.ts hooks/use-hold-repeat.ts components/recipes/cook-timers.tsx components/recipes/cook-timers.test.tsx
git commit -m "Set the manual timer in half minutes and speed up while held"
```

### Task 4: Seed data, docs and full checks

**Files:**

- Modify: `scripts/seed-dev-data.mjs` (every `{N min}`, `{N h}`, `{N s}` in steps -> `N min` etc. without braces; amounts stay in braces)
- Modify: `docs/superpowers/plans/2026-11-21-umai-roadmap.md` (tick "Tap-to-start timers in steps", add sub-item `- [x] Manual timer in half minutes, hold +/− to move faster`)
- Modify: `CLAUDE.md` (in "Timer push notifications": one line that times in step text are found by `lib/timers/step-times.ts` and are buttons only in cook mode; `Timer.source` stops a second timer for the same step time)

- [x] **Step 1: Fix the seed**

Check: `grep -nE "\{[0-9,.]+ ?(min|h|s)\}" scripts/seed-dev-data.mjs` prints nothing; `npx vitest run scripts` passes.

- [x] **Step 2: Update the roadmap and CLAUDE.md** as listed above.

- [x] **Step 3: Run all checks**

Run: `npm run format && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`
Expected: all pass.

- [x] **Step 4: Commit**

```bash
git add scripts/seed-dev-data.mjs docs/superpowers/plans/2026-11-21-umai-roadmap.md CLAUDE.md
git commit -m "Keep times out of scalable braces in the seed, tick the roadmap"
```
