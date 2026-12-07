# Cook notes ("Poznámka na příště") – design

Replaces the roadmap item "Cooking journal (optional)" with its smallest useful part.

## Why

The owner does not expect to use a full cooking journal (ratings, history page). What does get lost between cooks is what to change next time ("příště méně soli", "trouba peče rychleji, stačí 25 min"). A note written right after cooking and shown when the recipe is opened again keeps that.

## Goals

- After a cook, an optional note can be written on the "Dobrou chuť!" screen.
- The recipe detail shows all notes of that recipe with their date, newest first.
- A note can be deleted.

## Non-goals

- Ratings, a journal or history page, editing a note (write a new one instead).
- Showing notes inside cook mode steps.
- Notes without a cook (a note always belongs to one cook).

## Anti-goals

- The done screen must not get in the way: an empty note saves nothing and closing cook mode without saving loses nothing else.
- Deleting a note must not delete the cook ("Naposledy vařeno" and "Co dneska?" keep working).

## Approaches

1. **Note column on `cooks` (picked).** `cooks.note` (nullable text). The note belongs to the cook it describes, the date is `cooked_at`, delete sets it to NULL. One migration, no new table.
2. Separate `cook_notes` table. More flexible (several notes per cook, notes without a cook), but nothing needs that.
3. One editable note per recipe (a recipe field). Simpler, but loses the dates and the "what changed when" history, and overlaps with editing the recipe itself.

## Design

- **Schema:** `cooks.note text` nullable, new migration.
- **Recording:** `recordCook(recipeId)` returns the new cook id. Cook mode keeps it in state.
- **Done screen (`CookDone`):** a textarea "Poznámka na příště" (placeholder e.g. "Co příště udělat jinak?") and a "Uložit poznámku" button, disabled while the text is blank or the cook id is not known yet. Saving calls a server action `saveCookNote(cookId, note)` (trimmed, max 1000 characters, blank is rejected), then shows "Poznámka uložena" instead of the form. Pending and error states like other forms.
- **Detail:** below "Naposledy vařeno …" in the heading, a list "Poznámky na příště" when the recipe has any: date (Prague calendar date, like "Naposledy vařeno") and text, newest first. Each note has an icon button "Smazat poznámku" (accessible name) that calls `deleteCookNote(cookId)` (sets `note` to NULL) without a confirmation dialog.
- **Data:** recipe details load the notes (`cooks` rows of the recipe with a non-NULL note, ordered by `cooked_at` desc).
- **Server actions** call `requireDevice()` and revalidate `/recipes/{id}`; testable helpers live in `lib/recipes/cooks.ts`.
- **Tests:** unit tests for the helpers and actions, component tests for the done screen and the notes list; the E2E cook flow writes a note and sees it in the detail.

## Left to the builder

Exact copy beyond the names above, the textarea size, how the notes list looks within the heading (follow the existing detail style).
