# Unit Conversion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scaled amounts read naturally ("2,5 kg", "250 g", "1½ lžíce"), and an amount in lžíce, lžička or hrnek opens a popover with its weight and volume ("2 lžíce ≈ 20 g · 30 ml").

**Architecture:** One pure formatter (`formatQuantity`) replaces `formatAmount` wherever an amount is shown. A pure conversion module knows the spoon and cup units and a built-in table of grams per lžíce for common ingredients, matched by name without diacritics. A client component `ConvertibleAmount` renders a formatted amount and, for spoon and cup units, a button with `IconArrowsExchange` that opens a shadcn Radix `Popover`.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind v4, shadcn (`radix-nova`, `radix-ui`), Vitest + Testing Library (jsdom), `@tabler/icons-react`.

**Spec:** `docs/superpowers/specs/2026-12-07-unit-conversion-design.md`

## Global Constraints

- Branch `unit-conversion`, one commit per task, no Co-Authored-By trailer.
- No em dash (U+2014) and no `U+2192` anywhere (code, comments, copy, commits); use `–` or `-` and `->`.
- Self-documenting names; comments only for the "why". 4-space indent, Prettier (`npm run format`).
- No Base UI: the popover is shadcn over Radix (`npx shadcn add popover`).
- Units are never rewritten in the database; conversion happens only when an amount is shown.
- Volumes: lžíce 15 ml, lžička 5 ml, hrnek 240 ml. Grams: table value per lžíce; lžička = a third of it; hrnek = 16 lžíce.
- Popover copy: `{amount} ≈ {g} · {ml}` when the weight is known, `{amount} = {ml}` when it is not, e.g. `2 lžíce ≈ 20 g · 30 ml`, `2 lžíce = 30 ml`.

## Review Focus

- `dl` and units the formatter does not know ("stroužky", "plátků", "") must keep their unit text and only get quarter rounding. -> Task 1 test "keeps unknown units".
- An amount with no unit (`{1} cibuli`, ingredient with empty unit) must still print a number, without a trailing space. -> Task 1 test.
- "Moučkový cukr" and "Arašídové máslo" must hit their own row, not "cukr" or "máslo". -> Task 2 test "prefers the longest match".
- In step text the ingredient name follows the amount in another case ("{2 lžíce} mouky", "{1 lžíci} másla"); the match has to work on word stems. -> Task 2 and Task 3 tests.
- The cook checklist row is already a button (toggles the check); a second button inside it would be invalid HTML. -> Task 3 keeps the checklist plain (test "the cook checklist shows no conversion button").

---

### Task 1: `formatQuantity` replaces `formatAmount`

**Files:**

- Create: `lib/recipes/quantity.ts`, `lib/recipes/quantity.test.ts`
- Modify: `lib/utils.ts` (delete `formatAmount`), `lib/utils.test.ts` (delete its `describe`)
- Modify: `components/recipes/recipe-ingredient-list.tsx` (`scaledQuantity` uses `formatQuantity`), `components/recipes/scalable-text.tsx` (`ScaledAmount` uses `formatQuantity`)
- Modify: `components/recipes/scalable-text.test.tsx` and any other test whose expected text changes (`npm test` lists them)

**Interfaces:**

- Produces: `formatQuantity(amount: number, unit: string): string` – the whole displayed text, number plus unit (`"2,5 kg"`, `"1½ lžíce"`, `"3"` for an empty unit).

- [x] **Step 1: Write the failing tests** in `lib/recipes/quantity.test.ts`

```ts
describe("formatQuantity", () => {
  it("switches grams to kilograms from 1000", () => {
    expect(formatQuantity(2400, "g")).toBe("2,4 kg");
    expect(formatQuantity(1000, "g")).toBe("1 kg");
  });
  it("switches kilograms to grams below 1 kg", () => {
    expect(formatQuantity(0.25, "kg")).toBe("250 g");
  });
  it("does the same for millilitres and litres", () => {
    expect(formatQuantity(1500, "ml")).toBe("1,5 l");
    expect(formatQuantity(0.3, "l")).toBe("300 ml");
  });
  it("rounds grams and millilitres to fives from 100, whole from 10, halves below", () => {
    expect(formatQuantity(333, "g")).toBe("335 g");
    expect(formatQuantity(12.4, "ml")).toBe("12 ml");
    expect(formatQuantity(2.3, "g")).toBe("2,5 g");
    expect(formatQuantity(0.1, "g")).toBe("0,5 g");
  });
  it("rounds other units to quarters shown as fractions", () => {
    expect(formatQuantity(1.5, "lžíce")).toBe("1½ lžíce");
    expect(formatQuantity(0.75, "lžičky")).toBe("¾ lžičky");
    expect(formatQuantity(1 / 3, "hrnku")).toBe("¼ hrnku");
    expect(formatQuantity(0.05, "ks")).toBe("¼ ks");
    expect(formatQuantity(3, "ks")).toBe("3 ks");
  });
  it("keeps unknown units", () => {
    expect(formatQuantity(2.5, "dl")).toBe("2½ dl");
    expect(formatQuantity(2, "stroužky")).toBe("2 stroužky");
  });
  it("prints only the number when there is no unit", () => {
    expect(formatQuantity(1, "")).toBe("1");
  });
  it("treats metric units case-insensitively", () => {
    expect(formatQuantity(1200, "G")).toBe("1,2 kg");
  });
});
```

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run lib/recipes/quantity.test.ts`
Expected: FAIL, `formatQuantity` is not exported.

- [x] **Step 3: Implement `formatQuantity` in `lib/recipes/quantity.ts`**

Normalize g/kg to grams and ml/l to millilitres, show `kg`/`l` from 1000 with at most one decimal, otherwise round per the rules above; numbers through `Intl.NumberFormat("cs-CZ")` (decimal comma, thousands grouping). Quarter fractions: `.25 -> ¼`, `.5 -> ½`, `.75 -> ¾`, glued to the whole part (`1½`, `½`). Then switch `scaledQuantity` and `ScaledAmount` to it and delete `formatAmount` and its tests.

- [x] **Step 4: Run the tests and verify they pass**

Run: `npm test`
Expected: PASS. Fix expected texts in existing component tests that changed only because of the new rounding (e.g. `"0,33 hrnku"` -> `"¼ hrnku"`).

- [x] **Step 5: Commit**

```bash
git add lib/recipes/quantity.ts lib/recipes/quantity.test.ts lib/utils.ts lib/utils.test.ts components/recipes
git commit -m "Format scaled amounts with kg/l switching and quarter fractions"
```

---

### Task 2: Spoon and cup conversion with the ingredient table

**Files:**

- Create: `lib/recipes/spoon-conversion.ts`, `lib/recipes/spoon-conversion.test.ts`

**Interfaces:**

- Consumes: `formatQuantity` (Task 1), `removeDiacritics` from `lib/utils.ts`.
- Produces:
  - `type SpoonUnit = "lžíce" | "lžička" | "hrnek"`
  - `spoonUnitOf(unit: string): SpoonUnit | null` – recognizes every form, case-insensitive: lžíce, lžíci, lžic, lžíc; lžička, lžičky, lžičku, lžiček; hrnek, hrnky, hrnku, hrnků; abbreviations `PL` (lžíce) and `ČL`/`CL` (lžička).
  - `gramsPerTablespoon(ingredientText: string): number | null` – table lookup.
  - `describeConversion(amount: number, unit: string, ingredientText: string): string | null` – the popover copy for an already scaled amount, `null` when the unit is not a spoon or cup.

- [x] **Step 1: Write the failing tests**

```ts
describe("spoonUnitOf", () => {
  it.each([
    ["lžíce", "lžíce"],
    ["lžic", "lžíce"],
    ["PL", "lžíce"],
    ["lžičky", "lžička"],
    ["lžiček", "lžička"],
    ["ČL", "lžička"],
    ["hrnků", "hrnek"],
  ])("%s -> %s", (unit, expected) => expect(spoonUnitOf(unit)).toBe(expected));
  it("ignores other units", () => {
    expect(spoonUnitOf("g")).toBeNull();
    expect(spoonUnitOf("ks")).toBeNull();
    expect(spoonUnitOf("")).toBeNull();
  });
});

describe("gramsPerTablespoon", () => {
  it("finds an ingredient by its name without diacritics", () => {
    expect(gramsPerTablespoon("Hladká mouka")).toBe(10);
  });
  it("matches word stems, so other cases work in step text", () => {
    expect(gramsPerTablespoon("mouky a")).toBe(10);
    expect(gramsPerTablespoon("másla")).toBe(14);
  });
  it("prefers the longest match", () => {
    expect(gramsPerTablespoon("Moučkový cukr")).toBe(8);
    expect(gramsPerTablespoon("Arašídové máslo")).toBe(16);
  });
  it("returns null for an unknown ingredient", () => {
    expect(gramsPerTablespoon("Dračí ovoce")).toBeNull();
  });
});

describe("describeConversion", () => {
  it("gives weight and volume when the ingredient is known", () => {
    expect(describeConversion(2, "lžíce", "Hladká mouka")).toBe("2 lžíce ≈ 20 g · 30 ml");
  });
  it("gives only the volume when it is not", () => {
    expect(describeConversion(2, "lžíce", "Dračí ovoce")).toBe("2 lžíce = 30 ml");
  });
  it("uses a third of a tablespoon for a teaspoon and 16 for a cup", () => {
    expect(describeConversion(3, "lžičky", "cukr")).toBe("3 lžičky ≈ 12 g · 15 ml");
    expect(describeConversion(1, "hrnek", "mouka")).toBe("1 hrnek ≈ 160 g · 240 ml");
  });
  it("is null for units that are not spoons or cups", () => {
    expect(describeConversion(200, "g", "mouka")).toBeNull();
  });
});
```

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run lib/recipes/spoon-conversion.test.ts`
Expected: FAIL, module not found.

- [x] **Step 3: Implement `lib/recipes/spoon-conversion.ts`**

The table is a list of `[stem, gramsPerTablespoon]`. Stems are lowercase without diacritics and may have several words; a stem matches when each of its words is the start of consecutive words of the normalized text ("arasidov masl" matches "arasidove maslo"); the longest matching stem wins. Values (grams per lžíce):

| Stem          | g   | Stem                    | g   | Stem                             | g   |
| ------------- | --- | ----------------------- | --- | -------------------------------- | --- |
| mouk          | 10  | mouckov cukr            | 8   | cukr                             | 12  |
| sul, sol      | 18  | olej                    | 13  | masl                             | 14  |
| arasidov masl | 16  | sadl                    | 13  | med                              | 21  |
| kakao         | 7   | skrob, solamyl          | 9   | prasek do peciv, prasku do peciv | 12  |
| jedl sod, sod | 14  | ryz                     | 13  | vlock                            | 6   |
| strouhank     | 7   | krupic                  | 11  | cukr krupic                      | 12  |
| paprik        | 7   | kmin                    | 6   | pepr                             | 6   |
| skoric        | 8   | bylin, oregan, majorank | 2   | majonez                          | 14  |
| kecup         | 17  | horcic                  | 15  | sojov omack                      | 16  |
| ocet, oct     | 15  | stav                    | 15  | smetan                           | 15  |
| jogurt        | 15  | tvaroh                  | 15  | mlek                             | 15  |
| vod           | 15  | protlak                 | 16  | tahini                           | 15  |
| mak           | 9   | sezam                   | 9   | kokos                            | 5   |
| mandl         | 8   | orech                   | 8   | parmazan                         | 5   |
| syr           | 6   | drozd                   | 9   | zelatin                          | 10  |
| cock          | 12  | sirup                   | 20  |                                  |     |

`describeConversion` formats the left side with `formatQuantity(amount, unit)` and the grams and ml with `formatQuantity(…, "g" | "ml")`.

- [x] **Step 4: Run the tests and verify they pass**

Run: `npx vitest run lib/recipes/spoon-conversion.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add lib/recipes/spoon-conversion.ts lib/recipes/spoon-conversion.test.ts
git commit -m "Convert spoons and cups to grams and millilitres from an ingredient table"
```

---

### Task 3: `ConvertibleAmount` with the popover, wired into the detail and cook mode

**Files:**

- Create: `components/ui/popover.tsx` (`npx shadcn add popover`, then check it imports from `radix-ui`)
- Create: `components/recipes/convertible-amount.tsx`, `components/recipes/convertible-amount.test.tsx`
- Modify: `components/recipes/recipe-ingredient-list.tsx` (quantity column), `components/recipes/cook-step-ingredients.tsx`, `components/recipes/scalable-text.tsx` (`ScaledAmount` and `ScalableText`), `components/recipes/cook-step-text.tsx`
- Leave plain: `components/recipes/cook-ingredient-checklist.tsx` (its row is a button)

**Interfaces:**

- Consumes: `formatQuantity` (Task 1), `spoonUnitOf`, `describeConversion` (Task 2).
- Produces:
  - `ConvertibleAmount({ amount, unit, ingredientText, className }: { amount: number; unit: string; ingredientText: string; className?: string })` – `"use client"`. For a spoon or cup unit: a `button` (accessible name `{formatted}, převést`) with the formatted amount and `IconArrowsExchange` (`size-[.9em] text-rice-dim`), opening a `Popover` whose content is `describeConversion(...)`. Otherwise a plain `span` with the formatted amount.
  - `ScaledAmount({ value, unit, factor, ingredientText })` – `ingredientText` is new, defaulting to `""`.
  - `textAfterAmount(segments: Segment[], index: number): string` in `scalable-text.tsx` (or next to `parseScalable`): the first four words of the next text segment, used as `ingredientText` for amounts in step text and notes.

- [x] **Step 1: Write the failing tests** in `components/recipes/convertible-amount.test.tsx` (and extend existing tests where named)

- `ConvertibleAmount` with `amount={2} unit="lžíce" ingredientText="Hladká mouka"` renders a button named `2 lžíce, převést`; clicking it shows `2 lžíce ≈ 20 g · 30 ml`.
- With `unit="g"` there is no button, only the text `250 g`.
- `ScalableText` with `"Přidej {2 lžíce} mouky."` and factor 1: clicking `2 lžíce, převést` shows `2 lžíce ≈ 20 g · 30 ml` (the name comes from the text after the amount).
- `ScalableText` with `"Přidej {2 lžíce} dračího ovoce."` shows `2 lžíce = 30 ml`.
- `RecipeIngredientList` with an ingredient `{ amount: 1, unit: "lžíce", name: "Olej" }` and factor 2 shows a button `2 lžíce, převést`.
- The cook checklist shows no conversion button: render `CookIngredientChecklist` with a lžíce ingredient and expect no element named `/převést/`.

- [x] **Step 2: Run them to verify they fail**

Run: `npx vitest run components/recipes`
Expected: FAIL, `ConvertibleAmount` is missing and the other components render plain text.

- [x] **Step 3: Add the popover and implement `ConvertibleAmount`, then wire it in**

Popover content styled with the existing tokens: `bg-slate text-rice rounded-card shadow-photo px-3.5 py-2.5 text-[.9rem]`, `side="top"`, closes on outside tap and Escape (Radix defaults). The button keeps the surrounding text style (no background, `font-semibold` in steps like today, `font-bold tabular-nums` in the lists) and gets a visible focus ring. The ingredient list and `CookStepIngredients` pass the ingredient `name` as `ingredientText`; `ScalableText` and `CookStepText` pass `textAfterAmount(segments, i)`. The checklist keeps `scaledQuantity`.

- [x] **Step 4: Run the tests and verify they pass**

Run: `npm test`
Expected: PASS.

- [x] **Step 5: Check it by hand** in `npm run dev` at phone width (375 px): a recipe detail with lžíce in the list and in a step, the popover opens above the amount and closes on a tap outside; cook mode step text and "V tomto kroku" the same; `npm run seed -- --reset` gives recipes with lžíce.

- [x] **Step 6: Commit**

```bash
git add components/ui/popover.tsx components/recipes package.json package-lock.json
git commit -m "Show spoon and cup conversions in a popover on the amount"
```

---

### Task 4: Docs and full checks

**Files:**

- Modify: `docs/superpowers/plans/2026-11-21-umai-roadmap.md` (tick "Unit conversion", add a sub-line: "kg/l both ways and quarter fractions; spoon and cup popover from a built-in ingredient table")
- Modify: `CLAUDE.md` (new section "Unit conversion": `formatQuantity` is the only amount formatter; the grams table lives in `lib/recipes/spoon-conversion.ts`; the cook checklist has no popover because its row is a button)
- Modify: `docs/superpowers/plans/2026-12-07-step-timers.md` (tick all its steps: the feature is merged in PR #50 but the boxes stayed empty)
- Modify: this plan (tick the steps)

- [x] **Step 1: Update the roadmap, CLAUDE.md and both plans** as listed above.

- [x] **Step 2: Run all checks**

Run: `npm run format:check && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`
Expected: all pass. The E2E specs read amounts like `500 g`; if one fails only because of the new formatting, fix its expectation.

- [x] **Step 3: Commit**

```bash
git add docs CLAUDE.md
git commit -m "Tick unit conversion in the roadmap and document it"
```
