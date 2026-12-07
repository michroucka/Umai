# Tap-to-start timers in steps – design

Roadmap item "Tap-to-start timers in steps" (section 7). Branch `step-timers`.

## Why

The user cooks in cook mode, step by step. When a step says "duš 15 min", one tap on that time should start the timer, instead of opening "Časovač" and picking minutes by hand. The manual timer also only allows whole minutes, which is too coarse for things like eggs (6:30).

## Goals and non-goals

- Goal: times in the step text are tappable in cook mode and start a timer at once.
- Goal: the manual timer allows half minutes, and long times are quick to set by holding the button.
- Non-goals: tappable times on the recipe detail page; a new markup or database field for times; editing a timer after it started.

## Approaches considered

- **Picked: detect times in the step text when it is shown.** Works for every existing recipe, no change to the form, import or database. It can also match a time nobody waits for ("3 min z každé strany"), which is harmless.
- Own markup in the text (`[15 min]`, like `{500 g}`): precise, but old recipes would need editing and the import and form tips get another rule.
- A minutes column per step: a migration and a form field, only one time per step, and the time is no longer where you read it.

## Decided

### Times in steps (cook mode only)

- Recognized: a number (`15`, `2,5`, `2.5`) followed by a unit: `min`, `minut(a/y/u)`, `h`, `hod`, `hodin(a/y/u)`, `s`, `sek`, `sekund(a/y/u)`, case-insensitive, with or without a space.
- A compound time like `6 min 30 s` or `1 h 30 min` is one timer (6:30, 1:30:00).
- A range like `10–12 min` or `10-12 min` starts the shorter time (10 min); the whole range is the button.
- Times inside `{…}` scalable amounts are not touched (those are quantities, and scale with portions).
- Each recognized time is a button inside the step text: semibold, yuzu underline, a small alarm icon. Tapping starts the timer at once, without a dialog, and unlocks the alarm chime like the manual timer does.
- Timer label: `Krok 3 · 15 min` (step number and the time as written, normalized), so several running timers can be told apart.
- If a timer started from the same time in the same step is still running, tapping again does not start a second one (the button shows it is running, e.g. pressed state).
- The recipe detail page keeps plain text.

### Manual timer

- The custom value moves in 30 s steps: tap + / − adds or removes 30 s. Range 30 s to 180 min. Shown as `6:30` (and `1:05:00` above an hour).
- Holding + or −: after ~0.4 s it repeats; the first few repeats move by 1 min, then by 5 min, then by 10 min while still held. Release stops it. At the range limit the repeat stops and the button is disabled.
- Presets stay as they are.

### Seed data

- `scripts/seed-dev-data.mjs` has times inside `{…}` (`{10 min}`, `{2,5 h}`), so they scale with portions. Move them out of the braces, matching the rule the import and form tips already state ("časy bez závorek").

### Tests

- Unit tests for the time parser (units, decimals, compound times, ranges, braces left alone, no match inside words like "hodně" or "sekaná", no match on a bare number).
- Component test: tapping a time in cook mode adds a timer with the right duration and label; tapping again while it runs adds nothing.
- Component test for the manual picker: 30 s steps, limits, hold-to-repeat with fake timers.
- E2E smoke test for cook mode still passes.

## My calls (check these)

- Repeat timing while held: first repeat after 500 ms, then every 300 ms (slowed down from 400/150 ms after trying it); 4 repeats by 1 min, the next 6 by 5 min, then by 10 min. With bigger steps the value snaps to that step's multiple (7:30 + 5 min -> 10:00), so it lands on round numbers.
- "Same timer" for the repeat-tap guard means same recipe, same step and same duration.
- The roadmap gets a sub-item for the manual timer's half minutes.

## Left to the builder

- File names and component split (a pure parser in `lib/timers/`, a cook-step text component).
- How the hold-to-repeat is implemented (pointer events, a small hook), as long as it works with touch and keyboard (Enter/Space taps still step by 30 s).
- Exact icon size and pressed-state styling within the existing look.
