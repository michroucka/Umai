# Favorites and recently cooked – design

Roadmap item "Favorites and recently cooked" (section 7). Branch `favorites`.

## Why

Get to the household's go-to recipes and to what was cooked lately in one tap from the home page, without searching.

## Decided

- Favorites are shared by the whole household (all paired devices), not per device.
- Home page layout, approach A:
  - "Oblíbené" is the first chip after "Vše" in the existing tag filter row. It combines with tags and the name search (AND), lives in the URL as `?fav=1` and is written with `window.history.replaceState` like `?tag=`.
  - "Naposledy vařené": a horizontal strip of cards above "Všechny recepty", newest first. Shown only when no filter and no search is active, and only when something was cooked.
  - A heart button on every card (grid and strip) and on the detail.
- "Recently cooked" only records when a recipe was cooked. Notes and history views belong to the later "Cooking journal" item.

## Approaches considered

- **A (picked): favorites as a filter chip + a recently-cooked strip.** Reuses the tag filter and its URL handling; recent cooks are visible right on opening the app without making the page much longer.
- B: two separate sections "Oblíbené" and "Naposledy vařené" above the grid. Shows more at a glance, but the page grows and favorites appear twice.
- C: a sort switch (Vše / Oblíbené / Naposledy vařené). Least UI, but recent cooks hide behind a switch.

## Data

- `recipes.favorite`: integer boolean, default `false`, not null.
- New table `cooks`: `id`, `recipe_id` (FK, cascade on recipe delete), `cooked_at` (ISO text, server time). One row per cook, so the journal and "Co dneska?" can build on it later. Index on `recipe_id`.
- Migration via `npx drizzle-kit generate`.

## Behaviour

- **Toggle favorite** **(user)**: server action `toggleFavorite(recipeId, favorite)` (calls `requireDevice()`, sets the value, `revalidatePath("/")` and the detail path) and a `FavoriteButton` client component using `useOptimistic` + `useTransition`, so the heart flips instantly and rolls back if the action fails. Claude writes the tests and a skeleton; the user writes the logic.
- **Record a cook**: when cook mode reaches the "Dobrou chuť!" screen for the first time in that session, the client calls `recordCook(recipeId)` once (going back and forward again does not add a second row). Fire and forget; a failure does not disturb the done screen.
- **Recently cooked strip**: distinct recipes by their latest `cooked_at`, at most 6.
- **Detail**: heart in the photo bar next to the "…" menu; under the title a quiet line "Naposledy vařeno dnes / včera / před N dny" (or nothing if never cooked).

## Claude's calls (correct me)

- Heart on the card sits over the top-right corner of the photo, as a sibling of the card link (not inside it), so tapping it does not open the recipe; it has an accessible name "Přidat do oblíbených" / "Odebrat z oblíbených" and `aria-pressed`.
- Strip cards reuse `RecipeCard` at a fixed width (~150 px on phones), scrolling sideways like the tag row.
- `npm run seed` marks a few samples as favorites and adds some cooks; `--clear` also deletes cooks.
- E2E: mark a recipe favorite, filter by "Oblíbené", unmark it. Cook mode to the end shows the recipe in "Naposledy vařené".

## Non-goals

- Per-device favorites, cook notes or ratings, a cooking history page.
