# Unit conversion – design

Roadmap item "Unit conversion" (section 7, `docs/superpowers/plans/2026-11-21-umai-roadmap.md`).

## Why

- After scaling portions the app shows "2 500 g" or "1 500 ml"; "2,5 kg" and "1,5 l" read better.
- While cooking the user has had to look up how many grams or millilitres "3 lžíce" of something is. The app should answer that on the spot.

## Goals

1. Nicer amounts after scaling (from the mockup, `formatQuantity`, extended to both directions): amounts in g/kg and ml/l are first turned into grams or millilitres, then shown as `kg`/`l` from 1000 (one decimal, "2,4 kg") and as `g`/`ml` below 1000 (a recipe with "1 kg" at a quarter of the portions shows "250 g", not "0,25 kg"). Rounding: g and ml from 100 to fives, from 10 to whole numbers, below 10 to halves; other units to quarters, shown as ¼ ½ ¾ ("1½ lžíce"). Applies wherever an amount is shown: ingredient list in the detail, scalable `{…}` amounts in steps, cook mode (step ingredients, checklist).
2. Spoon and cup conversion: an amount in lžíce, lžička or hrnek gets a small `IconArrowsExchange` after it (`text-rice-dim`; inside the nori chip for amounts in step text). Tapping the amount opens a popover: "2 lžíce ≈ 20 g · 30 ml". Without a known weight it shows only ml ("2 lžíce = 30 ml"). Other units (g, ml, ks, stroužky…) have no icon and no popover.

## Non-goals

- The mockup's "Původní | Gramy" switch and the "Vždy převádět na gramy" setting: the AI import already converts cups and ounces to metric, so the switch would have nothing to show. A stray cup still gets the popover.
- Storing weights per ingredient in the database, AI-filled weights, a form field for them.
- Changing how units are stored: conversion happens only when an amount is shown.

## Approaches

1. **Built-in table of common ingredients (picked).** About 40 ingredients measured by spoon or cup (mouka, cukr, moučkový cukr, olej, máslo, med, sůl, kakao, rýže, paprika, kmín…) with grams per lžíce, matched by ingredient name without diacritics (like `tagKey`). Works for every existing recipe at once, no migration, no AI, easy to test. Unknown ingredients fall back to ml.
2. AI fills grams per unit at import: new column, form field, prompt change. Covers unusual ingredients, but old and manual recipes would have no weight.
3. Both, AI value overriding the table. Most work; worth it only if the table proves too thin, possibly as part of "AI recipe upgrade".

The user picked 1.

## Decided

- Volumes: lžíce = 15 ml, lžička = 5 ml, hrnek = 240 ml. Grams: table value per lžíce, lžička = a third of it, hrnek = 16 lžíce.
- Unit names are matched in all their forms (lžíce/lžic, lžička/lžičky/lžiček, hrnek/hrnky/hrnků), case-insensitively.
- Converted values are shown approximately ("≈") and rounded with the same rules as goal 1.
- Popover: shadcn `Popover` over Radix (`npx shadcn add popover`, style `radix-nova` like the rest of `components/ui`), opens on tap, closes on tap outside or Escape. The amount is a `button` with an accessible name like "2 lžíce, převést".

## Left to the builder (Claude's calls)

- The exact table values and name matching (whole word vs. prefix, e.g. "Hladká mouka" -> mouka, "Moučkový cukr" before "cukr").
- Where the shared formatting lives (`lib/units.ts` / a new `lib/recipes/unit-conversion.ts`) and how `formatAmount`, `scaledQuantity` and `ScaledAmount` move onto it.
- Popover placement and styling within the existing tokens (`bg-slate`, `rounded-card`, `shadow-photo`).
