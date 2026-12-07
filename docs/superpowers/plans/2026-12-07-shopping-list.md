# Shopping List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A household-wide shopping list on `/shopping`: recipes added from the detail (scaled to the chosen portions) plus own free-text items, merged by ingredient, ticked off in the shop and cleared with "Smazat odškrtnuté".

**Architecture:** Two tables, `shopping_recipes` (one row per recipe in the list) and `shopping_items` (copied, scaled ingredient rows plus own items). A plain module `lib/shopping/shopping-store.ts` reads and writes them; a pure function in `lib/shopping/merge-items.ts` merges rows for display. Server actions in `lib/actions/shopping.ts` wrap the store with `requireDevice()` and `revalidatePath`. The `/shopping` server page loads the list and renders a client `ShoppingList` with `useOptimistic`; the recipe detail gets a "Do nákupu" button in the cook bar.

**Tech Stack:** Next.js 16 App Router, React 19 (`useOptimistic`, `useTransition`), Drizzle ORM + better-sqlite3, drizzle-kit, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-shopping-list-design.md`

## Global Constraints

- UI copy is Czech; code, comments, commits English. No em dash (U+2014) anywhere, arrows as `->`.
- Self-documenting code, comments only for "why".
- Client components must not import DB modules (`db`, `lib/shopping/shopping-store.ts`); `npm run build` catches it, Vitest does not.
- `"use server"` files export only async actions; testable helpers go in plain modules.
- Every server action and data page calls `requireDevice()`.
- The list is shared by all devices (no device id anywhere in this feature).
- Migration generated with `npx drizzle-kit generate` (never hand-written), becomes `drizzle/0007_*.sql`.
- Amounts are formatted only with `formatQuantity` (`lib/recipes/quantity.ts`); name keys only with `tagKey` (`lib/recipes/tag-names.ts`).
- No item of this plan is **(user)**: Claude writes all of it.

## Review Focus

- Deleting a recipe that is in the list removes its entry and items, the list shows no orphan rows. Test in Task 1.
- Adding a recipe again with other portions keeps the ticks of ingredients that were ticked, and a newly added ingredient starts unticked. Test in Task 1.
- "Smazat odškrtnuté" drops a recipe whose items are all gone, but keeps a recipe with an unticked item left. Test in Task 1.
- 800 g and 0.4 kg of the same ingredient (name differs only in case or diacritics) show as one row "1,2 kg". Test in Task 2.
- An own item that is empty or only spaces is not added. Test in Task 3.

---

### Task 1: Schema, migration, shopping store

**Files:**

- Modify: `db/schema.ts`, `lib/types.ts`
- Create: `drizzle/0007_*.sql` (generated), `lib/shopping/shopping-store.ts`
- Test: `lib/shopping/shopping-store.test.ts`

**Interfaces:**

- Produces:
  - Tables `shoppingRecipes` (`recipeId` integer PK, FK `recipes.id` cascade; `portions` integer not null; `addedAt` text not null) and `shoppingItems` (`id` PK autoincrement; `recipeId` integer nullable, FK `shoppingRecipes.recipeId` cascade; `ingredientId` integer nullable, no FK; `name` text not null; `amount` real nullable; `unit` text nullable; `checked` integer boolean not null default false; `createdAt` text not null).
  - `lib/types.ts`: `export type ShoppingItem = InferSelectModel<typeof shoppingItems>;` and `export type ShoppingListRecipe = { recipeId: number; name: string; portions: number };`
  - `lib/shopping/shopping-store.ts`:
    - `putRecipeInList(recipeId: number, portions: number): void`
    - `insertOwnItem(name: string): void`
    - `setItemsChecked(itemIds: number[], checked: boolean): void`
    - `removeRecipeFromList(recipeId: number): void`
    - `deleteCheckedItems(): void`
    - `getShoppingList(): Promise<{ recipes: ShoppingListRecipe[]; items: ShoppingItem[] }>` (recipes by `addedAt`, items by `id`)
    - `getShoppingPortions(recipeId: number): Promise<number | null>`

- [ ] **Step 1: Write the failing tests** in `lib/shopping/shopping-store.test.ts` (real test DB like `lib/recipes/cooks.test.ts`; `beforeEach` deletes `recipes` and `shoppingItems`). Insert a recipe "Bábovka" with `portions: 4` and ingredients Mouka 200 g, Vejce 3 `""`, Sůl `null` "dle chuti". Cases:
  - `putRecipeInList(id, 8)` -> items Mouka `amount 400` unit `g`, Vejce `6` unit `""`, Sůl `null` "dle chuti", each with `recipeId` and `ingredientId` set, `checked false`; `getShoppingPortions(id)` is `8`.
  - Ticks survive a re-add: tick the Mouka item, `putRecipeInList(id, 2)` -> Mouka `amount 100` and `checked true`, Vejce `checked false`; exactly 3 items; `getShoppingList().recipes` has one entry with `portions 2` and its `addedAt` unchanged.
  - A new ingredient added to the recipe after the first add starts unticked on re-add.
  - `insertOwnItem("Mléko")` -> item with `recipeId null`, `unit null`, `amount null`.
  - `deleteCheckedItems()` with all of a recipe's items ticked removes the recipe from `getShoppingList().recipes`; with one item still unticked the recipe stays; ticked own items are deleted, unticked stay.
  - `removeRecipeFromList(id)` deletes the entry and its items, own items stay.
  - Deleting the row in `recipes` removes its entry and items (cascade).
  - `getShoppingPortions` of a recipe not in the list is `null`.

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run lib/shopping/shopping-store.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Add the tables to `db/schema.ts`, generate the migration** with `npx drizzle-kit generate`, add the types to `lib/types.ts`.

- [ ] **Step 4: Implement `lib/shopping/shopping-store.ts`.** `putRecipeInList` runs in one `db.transaction`: read the recipe and its ingredients (throw if the recipe does not exist), remember the ticked `ingredientId`s of the old rows, upsert `shopping_recipes` (keep `addedAt` on conflict, update `portions`), delete the recipe's old items, insert the new ones with `amount = ingredient.amount * portions / recipe.portions` (null stays null) and `checked` from the remembered set. `deleteCheckedItems` deletes ticked items and then `shopping_recipes` rows with no items left, in one transaction.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run lib/shopping/shopping-store.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit** `git commit -m "Store the shopping list"`

### Task 2: Merging rows for display

**Files:**

- Create: `lib/shopping/merge-items.ts`
- Test: `lib/shopping/merge-items.test.ts`

**Interfaces:**

- Consumes: `ShoppingItem`, `ShoppingListRecipe` from `lib/types.ts`.
- Produces:
  - `export type ShoppingRow = { key: string; itemIds: number[]; name: string; quantity: string | null; recipeNames: string[]; checked: boolean };`
  - `export function mergeShoppingItems(items: ShoppingItem[], recipes: ShoppingListRecipe[]): ShoppingRow[]`

- [ ] **Step 1: Write the failing tests.** Cases (items built with a small factory):
  - Mouka 200 g (Svíčková) + mouka 300 g (Bábovka) -> one row, `name "Mouka"` (first item's spelling), `quantity "500 g"`, `recipeNames ["Svíčková", "Bábovka"]` (in `recipes` order), `itemIds` both.
  - "Cukr" 800 g + "cukr" 0.4 kg -> one row `quantity "1,2 kg"`; "Mléko" 500 ml + 1 l -> `"1,5 l"`.
  - Same name, units "lžíce" and "g" -> two rows.
  - Vejce 3 `""` + vejce 2 `""` -> one row `quantity "5"`.
  - Sůl `null` "dle chuti" from two recipes -> one row, `quantity "dle chuti"`.
  - Ticked 200 g + unticked 300 g mouka -> two rows, the unticked one ("300 g") first, the ticked one last with `checked true`.
  - Own items "Mléko" twice -> two rows, `quantity null`, `recipeNames []`, never merged with a recipe "mléko" row.
  - Order: unticked rows in order of their first item's `id`, then ticked rows in the same order.

- [ ] **Step 2: Run and see them fail** `npx vitest run lib/shopping/merge-items.test.ts` (FAIL, module not found).

- [ ] **Step 3: Implement `mergeShoppingItems`.** Group key for recipe rows: `checked`, `tagKey(name)` and the unit key (`g`/`kg` -> `g` with kg amounts x1000, `ml`/`l` -> `ml` with l amounts x1000, other units trimmed and lowercased). Own rows get `own:{id}`. Quantity: sum of amounts formatted with `formatQuantity(sum, baseUnit)`; when no item of the group has an amount, the unit text itself (like `scaledQuantity` in `components/recipes/recipe-ingredient-list.tsx`); own rows `null`. `key` must be stable and unique per row (used as React key).

- [ ] **Step 4: Run the tests** `npx vitest run lib/shopping/merge-items.test.ts` -> PASS.

- [ ] **Step 5: Commit** `git commit -m "Merge shopping list rows by ingredient"`

### Task 3: Server actions

**Files:**

- Create: `lib/actions/shopping.ts`
- Test: `lib/actions/shopping.test.ts`

**Interfaces:**

- Consumes: the store functions from Task 1.
- Produces (all `"use server"`, all `Promise<void>`, all call `requireDevice()` first and `revalidatePath("/shopping")` after):
  - `addRecipeToShopping(recipeId: number, portions: number)` (also revalidates `/recipes/{recipeId}`; portions clamped to `MIN_PORTIONS`..`MAX_PORTIONS` from `lib/recipes/portions.ts`)
  - `addOwnShoppingItem(name: string)` (trims and collapses spaces, cuts to 100 characters; empty after trimming -> does nothing)
  - `setShoppingItemsChecked(itemIds: number[], checked: boolean)`
  - `removeRecipeFromShopping(recipeId: number)` (also revalidates `/recipes/{recipeId}`)
  - `clearCheckedShoppingItems()`

- [ ] **Step 1: Write the failing tests** following `lib/actions/toggle-favorite.test.ts` (mocked cookies, `pairDevice`, mocked `revalidatePath`):
  - each action changes the data as its store function does (one assertion per action through `getShoppingList`).
  - `addOwnShoppingItem("   ")` adds nothing; `addOwnShoppingItem("  2×   pečivo ")` stores `"2× pečivo"`.
  - `addRecipeToShopping(id, 500)` stores `99` portions.
  - revalidates `/shopping`, and `/recipes/{id}` for the recipe actions.
  - without a paired device every action rejects with `NEXT_REDIRECT` and changes nothing (one test looping over the actions).

- [ ] **Step 2: Run and see them fail** `npx vitest run lib/actions/shopping.test.ts`.

- [ ] **Step 3: Implement `lib/actions/shopping.ts`.** Put the own-item text normalizing in `lib/shopping/own-item-name.ts` (`normalizeOwnItemName(name: string): string`) so it stays testable outside the `"use server"` file.

- [ ] **Step 4: Run the tests** `npx vitest run lib/actions/shopping.test.ts` -> PASS.

- [ ] **Step 5: Commit** `git commit -m "Add shopping list server actions"`

### Task 4: The `/shopping` page

**Files:**

- Modify: `app/(app)/shopping/page.tsx`
- Create: `components/shopping/shopping-list.tsx`, `components/shopping/own-item-form.tsx`
- Test: `components/shopping/shopping-list.test.tsx`

**Interfaces:**

- Consumes: `getShoppingList` (Task 1), `mergeShoppingItems`, `ShoppingRow` (Task 2), actions (Task 3).
- Produces: `ShoppingList({ recipes, items }: { recipes: ShoppingListRecipe[]; items: ShoppingItem[] })` client component.

Layout, top to bottom, under the existing `PageHeader eyebrow="Nákupní seznam" title="Nákup"`:

1. `OwnItemForm`: a text input labelled "Přidat položku" with placeholder "Mléko, pečivo…", submits on Enter, clears after submit.
2. "Recepty" section (only when some recipe is in the list): per recipe its name as a link to `/recipes/{id}`, "{portions} porcí" with the plural forms of `PORTIONS_PLURAL_FORMS`, and an icon button with accessible name "Odebrat {name} z nákupu".
3. The list: per `ShoppingRow` a button row (`role="checkbox"`, `aria-checked`) with a circle like the detail ingredient list (`components/recipes/recipe-ingredient-list.tsx`), name, quantity, and the recipe names as a quiet second line; ticked rows struck through and dimmed.
4. "Smazat odškrtnuté" button when some row is ticked.
5. Empty state when there are no items and no recipes: heading "Seznam je prázdný", text "Přidej položku nahoře nebo recept tlačítkem Do nákupu v jeho detailu."

Ticking and adding an own item are optimistic with `useOptimistic` over `items` (an added own item gets a negative temporary id); on a failed action the optimistic state falls back to the server props and the error is logged, as in `components/recipes/favorite-button.tsx`. Removing a recipe and clearing run in `useTransition` without optimistic state.

- [ ] **Step 1: Write the failing component tests** (actions mocked with `vi.mock("@/lib/actions/shopping")`):
  - renders merged rows with quantity and recipe names; ticking a merged row calls `setShoppingItemsChecked([id1, id2], true)` and shows it ticked at once.
  - when the action rejects, the row returns to unticked.
  - typing "Mléko" + Enter calls `addOwnShoppingItem("Mléko")` and the row appears at once; the input is empty again.
  - "Smazat odškrtnuté" is hidden without ticked rows and calls `clearCheckedShoppingItems()` when tapped.
  - "Odebrat Bábovka z nákupu" calls `removeRecipeFromShopping(id)`.
  - no items and no recipes -> "Seznam je prázdný".

- [ ] **Step 2: Run and see them fail** `npx vitest run components/shopping`.

- [ ] **Step 3: Implement the components and the page.** The page is a server component: `await requireDevice()`, `getShoppingList()`, render `ShoppingList` inside the existing `PageTransition`. Use the app's tokens (`text-rice`, `text-rice-dim`, `font-serif`) as the rest of the app; phone first.

- [ ] **Step 4: Run** `npx vitest run components/shopping && npm run typecheck && npm run lint` -> PASS.

- [ ] **Step 5: Commit** `git commit -m "Show the shopping list"`

### Task 5: "Do nákupu" in the recipe detail

**Files:**

- Modify: `app/(app)/recipes/[id]/page.tsx`, `components/recipes/recipe.tsx`, `components/recipes/recipe-detail.tsx`, `components/recipes/recipe-cook-bar.tsx`
- Create: `components/recipes/shopping-button.tsx`
- Test: `components/recipes/shopping-button.test.tsx`, extend `components/recipes/recipe.test.tsx`

**Interfaces:**

- Consumes: `getShoppingPortions` (Task 1), `addRecipeToShopping` (Task 3).
- Produces:
  - `Recipe({ recipe, shoppingPortions }: { recipe: RecipeWithDetails; shoppingPortions: number | null })`: initial portions are `shoppingPortions ?? recipe.portions`.
  - `ShoppingButton({ recipeId, portions, shoppingPortions }: { recipeId: number; portions: number; shoppingPortions: number | null })`
  - `RecipeCookBar({ onCook, shopping }: { onCook: () => void; shopping: ReactNode })`: renders `shopping` before the "Vařit" button.

Button states (secondary variant, `IconShoppingCart`, same height as "Vařit"):

| `shoppingPortions` | label                                        | tap                                       |
| ------------------ | -------------------------------------------- | ----------------------------------------- |
| `null`             | "Do nákupu"                                  | `addRecipeToShopping(recipeId, portions)` |
| equals `portions`  | "V nákupu" with `IconCheck`, `aria-disabled` | nothing                                   |
| differs            | "Upravit nákup"                              | `addRecipeToShopping(recipeId, portions)` |

While the action runs the button is disabled. The new state arrives through `revalidatePath` (no optimistic state needed).

- [ ] **Step 1: Write the failing tests:** the three states and their taps in `shopping-button.test.tsx`; in `recipe.test.tsx` the detail starts at `shoppingPortions` when given and at `recipe.portions` otherwise.

- [ ] **Step 2: Run and see them fail** `npx vitest run components/recipes/shopping-button.test.tsx components/recipes/recipe.test.tsx`.

- [ ] **Step 3: Implement.** The page reads `getShoppingPortions(recipe.id)` next to `getRecipeDetails`. Check on a 375 px viewport that both buttons fit in the bar ("Vařit" stays the primary, wider one).

- [ ] **Step 4: Run** the tests above, `npm run typecheck`, `npm run lint` -> PASS.

- [ ] **Step 5: Commit** `git commit -m "Add recipes to the shopping list from the detail"`

### Task 6: Seed, E2E, docs

**Files:**

- Modify: `scripts/seed-dev-data.mjs`, `scripts/seed-dev-data.test.ts`, `CLAUDE.md`, `docs/superpowers/plans/2026-11-21-umai-roadmap.md`
- Create: `e2e/shopping.spec.ts`

- [ ] **Step 1: Seed.** Test first in `scripts/seed-dev-data.test.ts`: after seeding, the first sample recipe is in `shopping_recipes` with its own portions and its items, plus own items "Mléko" and "Pečivo"; `clearRecipes` also deletes own items. Then implement in `seedDevData` and `clearRecipes`. Run `npx vitest run scripts/seed-dev-data.test.ts` -> PASS.

- [ ] **Step 2: E2E** `e2e/shopping.spec.ts` using `e2e/helpers.ts`: create a recipe "Nákupní recept" with Mouka 100 g; in the detail tap "Do nákupu", see "V nákupu"; on `/shopping` see "Mouka" with "100 g" and "Nákupní recept"; add own "Mléko"; tick both; "Smazat odškrtnuté" -> both gone, "Seznam je prázdný"; back in the detail the button says "Do nákupu"; delete the recipe at the end (the specs share one database). Run `npm run test:e2e -- shopping` -> PASS.

- [ ] **Step 3: Docs.** `CLAUDE.md` gets a "Shopping list" section (tables, copy on add with tick carry-over by `ingredient_id`, merge rules in `lib/shopping/merge-items.ts`, clearing drops emptied recipes). Tick "Shopping list" in the roadmap.

- [ ] **Step 4: Full check** `npm run format && npm run lint && npm run typecheck && npm test && npm run build` -> all pass.

- [ ] **Step 5: Commit** `git commit -m "Seed, test end to end and document the shopping list"`
