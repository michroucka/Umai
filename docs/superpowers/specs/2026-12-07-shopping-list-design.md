# Shopping list – design

Roadmap item "Shopping list" (section 7). Branch `shopping-list`.

## Why

Replace the household's everyday shopping list app: add recipes you plan to cook, their ingredients land in one list together with your own items (mléko, pečivo), and you tick them off in the shop. Today `/shopping` is a "Připravujeme" placeholder.

## Decided

- **Shared** by all paired devices, stored on the server like favorites. In practice one person shops with one phone, but sharing keeps the door open for a second shopper.
- **Own items** as free text next to the recipe ingredients, so the list replaces a normal shopping list.
- **After shopping**: a manual "Smazat odškrtnuté" button. Unchecked items stay for next time. Nothing expires on its own.
- **Merged view**: the same ingredient from several recipes is one row with the summed amount and a quiet line with the recipe names ("Svíčková, Bábovka").
- **Approach A**: copy on add (below).

## Approaches considered

- **A (picked): copy on add.** "Do nákupu" copies the recipe's ingredients, scaled to the chosen portions, into `shopping_items`; each row remembers its recipe. Merging happens when the list is shown. Simple and predictable; the list does not change under your hands. Editing a recipe after adding it does not update the list (remove and add it again).
- B: live link. Store only "recipe X, 6 portions" and compute the ingredients from the current recipe each time. Recipe edits flow in, but ticks must be keyed by name and unit and get lost when an ingredient is renamed. More complex.
- C: merge on write. One row per ingredient, amounts added on insert and subtracted on removal. Removing a recipe is fragile. Dropped.

## Data

- `shopping_recipes`: `recipe_id` (PK, FK to `recipes`, cascade on delete), `portions` (integer), `added_at` (ISO text). One row per recipe in the list.
- `shopping_items`: `id`, `recipe_id` (nullable FK to `shopping_recipes.recipe_id`, cascade on delete; null = own item), `ingredient_id` (integer, nullable, no FK; the source ingredient, used to keep ticks when the recipe is added again), `name` (text), `amount` (real, nullable), `unit` (text, nullable; null for own items), `checked` (boolean, default false), `created_at` (ISO text).
- Migration via `npx drizzle-kit generate`.
- Deleting a recipe removes it and its items from the list (cascade).

## Behaviour

- **Add a recipe**: in the recipe detail, a "Do nákupu" button uses the portions currently set. One entry per recipe in the list.
  - When the recipe is already in the list, the detail's portions start at the stored portions (the page reads `shopping_recipes`), not at `recipe.portions`.
  - The button then says "V nákupu" and does nothing on tap while the portions match. When the user changes the portions it says "Upravit nákup" and tapping it replaces that recipe's rows with the new amounts.
  - Replacing keeps ticks: each copied row stores its source `ingredient_id` (plain integer, no FK), and a new row is ticked if the old row for the same ingredient was ticked.
- **Merging** (pure function in `lib/shopping/`): recipe rows merge when the name key (`tagKey`: trimmed, lowercase, no diacritics), the unit and the ticked state match; `g`/`kg` sum as grams and `ml`/`l` as millilitres. Different units stay separate rows ("2 lžíce" and "100 g" of the same thing). Rows without an amount ("dle chuti") merge by name and unit and show no number. An empty unit `""` (e.g. "3 vejce") is a unit like any other. Amounts are formatted with `formatQuantity`. Ingredient notes are not copied.
  - Ticked and unticked rows never merge: with 200 g of flour already ticked and 300 g added by another recipe, the list shows "300 g" open and "200 g" struck through, so nobody buys what is already in the basket.
  - Own items never merge, neither with each other nor with recipe rows; each is its own row.
- **Ticking** a merged row ticks all rows under it. Optimistic (`useOptimistic`), rolled back on failure.
- **Own item**: a text field at the top of the list ("Přidat položku"), Enter adds it. Own items have no amount parsing; "2× pečivo" stays text.
- **Smazat odškrtnuté** deletes ticked rows and, in the same transaction, the `shopping_recipes` rows that have no items left, so a fully bought recipe drops out of "Recepty" and its detail says "Do nákupu" again.
- **Page `/shopping`**: own field on top; "Recepty" section with the added recipes (name, portions, a remove button that removes the recipe and its items); then the list, unchecked first in the order they were added, checked at the bottom struck through; "Smazat odškrtnuté" below when something is checked. Empty state when there are no items and no recipes.
- **Sync**: the page reads fresh data on each visit (server component, `requireDevice()`). No live sync between phones.
- Server actions in `lib/actions/` each call `requireDevice()` and `revalidatePath("/shopping")` (plus the recipe detail where its button state changes).

## Claude's calls (correct me)

- "Do nákupu" sits in the sticky bottom bar next to "Vařit" as a secondary button with a cart icon, so it is reachable without scrolling.
- Single recipe ingredients cannot be deleted from the list; you tick off what you already have at home.
- Own items cannot be edited, only ticked or removed (remove = tick + "Smazat odškrtnuté", or a delete button on the row if it fits the layout).
- No badge with the item count on the "Nákup" tab.
- `npm run seed` adds one sample recipe and two own items to the list; `--clear` also clears the list.
- E2E: add a recipe to the list from the detail, add an own item, tick both, "Smazat odškrtnuté" empties the ticked rows, remove the recipe.

## Non-goals

- Live sync between devices, sorting by shop aisles or categories, ingredient notes in the list, editing amounts in the list, several lists, a "have at home" pantry.
