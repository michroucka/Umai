# Ingredient check-off in the recipe detail – design

Roadmap item "Ingredient check-off in the recipe detail" (features, `docs/superpowers/plans/2026-11-21-umai-roadmap.md`). The mockup has it; the detail redesign left it out.

## Why

The user ticks ingredients in the detail mainly while setting them out on the counter before cooking (mise en place), sometimes to check what they have at home. Both happen shortly before cooking, but the check at home can be hours earlier (morning check, evening cooking), and the installed app on iOS can reload in the background.

## Goals

- Each ingredient row in the detail gets a round check button (the mockup's `.check`: 26 px circle, `border-line`, checked `bg-nori-light` with a `IconCheck` in `text-ink`, spring scale). A checked row has its amount and name struck through at 45 % opacity, like the cook checklist.
- "Odškrtnout vše" next to the ingredients heading, shown only while something is checked; clears the recipe's checks.
- Checks survive leaving the recipe and reloading the app, per recipe, on this device.
- Checks are cleared when cook mode reaches "Dobrou chuť!" for that recipe, and on their own 12 hours after the last change.

## Non-goals

- Sharing with cook mode. Cook mode's checklist means "already added to the pot", the detail's means "set out / have it". They stay separate: cook mode keeps its own in-memory state that starts empty, and does not show the detail's checks.
- Syncing between devices (no server table).
- Check-off anywhere else (cards, shopping list).

## Approaches

1. **Check button only on the circle, in the existing detail list (picked).** `RecipeIngredientList` gets a leading circle button; amounts stay `IngredientAmount`, so spoon amounts keep their conversion popover. The tap target is the circle (at least 44 px, larger than the 26 px drawing), not the whole row.
2. Reuse the cook checklist row, where the whole row is one button. Easier to hit, but spoon amounts in the detail lose the conversion popover (a button cannot hold a button) and the detail list would diverge from today's look.

Storage has one sensible option: `localStorage`. `sessionStorage` does not survive an iOS reload; a server table is out of scope (no syncing).

## Decided

- One `localStorage` entry per recipe, holding the checked ingredient ids and the time of the last change; read with validation like `lib/timers/timer-storage.ts` (missing, corrupt or expired data gives no checks). Expired = more than 12 hours since the last change.
- Ids of ingredients that no longer exist (recipe edited) are ignored.
- Cook mode clears the entry when it reaches "Dobrou chuť!" (same place it records the cook).
- Accessible: the circle is `role="checkbox"` with `aria-checked` and a name like "Nachystáno: hladká mouka".

## Left to the builder (Claude's calls)

- Module and hook names, the storage key format.
- How the first render avoids a hydration mismatch (the server has no `localStorage`; render unchecked, then read after mount).
- Exact layout of the circle in the row and the "Odškrtnout vše" button styling within the existing tokens.
