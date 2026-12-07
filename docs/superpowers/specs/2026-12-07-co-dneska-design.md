# "Co dneska?" – design

Roadmap item "Co dneska?" (section 7). Branch `co-dneska`.

## Why

When nobody knows what to cook, one tap on the home page picks a recipe, so the household doesn't scroll the whole list or keep cooking the same few dishes.

## Goals and non-goals

- Goal: a random pick from what the home page currently shows, skipping recipes cooked in the last week.
- Non-goals: weighted picks (prefer long-uncooked recipes), a history of picks, sounds.

## Approaches considered

- Pure random from the visible list (the mockup). Simplest, all on the client, but it can pick yesterday's dinner.
- **Picked: skip recipes cooked in the last 7 days.** The server sends the ids cooked in that window; if skipping leaves nothing, pick from the whole visible list.
- Weighted toward long-uncooked recipes. Best picks, but harder to explain and to test.

## Decided

- Pool: the same list the grid shows (`filterRecipes` with name search, tags and `?fav=1`), minus recipes cooked in the last 7 calendar days in `Europe/Prague` (today and the 6 days before). If that leaves nothing, the pool is the whole visible list.
- "Jiný" never repeats the recipe just shown when the pool has more than one recipe.
- Data: a new query in `lib/recipes/cooks.ts` returns the ids cooked since the start of that window; the home page passes them to `RecipeList`. The pick itself is a pure function in `lib/recipes/` with unit tests (random source injected).
- Button: nori gradient card with a shuffle icon (`IconArrowsShuffle`) in yuzu, title "Co dneska?", subtitle "Vyberu náhodně", or "Vyberu náhodně z výsledků" while a search or filter is active. Below the chips on phones and tablets; from `lg` to the right of the search in a 300px column (mockup `.home-top`). Hidden when the visible list is empty.
- Dialog: bottom sheet on phones, centered dialog from `md`, like the existing cook mode sheet. Header "Co dneska?" and "N receptů ve hře", plus "bez receptů z posledního týdne" when something was skipped. A slot shows recipe names changing ever more slowly (mockup delays 70-320 ms, 9 ticks); with reduced motion it shows the result at once. Then the photo, time and tags, and the buttons "Jiný" (rolls again) and "Otevřít" (closes the dialog and opens the detail).
- Tests: unit tests for the pick and the recent-cooks query; an E2E test that opens the dialog and goes to the picked recipe.

## Left to the builder

- Component split and file names.
- Exact slot animation implementation (Motion or CSS), as long as reduced motion is respected.
- Announcing the final pick to screen readers (a polite live region is expected).
