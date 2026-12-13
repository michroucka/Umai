# Share and print a recipe

## Why

A recipe sometimes has to leave the app: sent to someone in a message, or printed for the kitchen. The app is private (paired devices only), so a link is useless to anyone else; the text and the printout must carry the whole recipe.

## Decided

- The detail's `⋯` menu gets "Sdílet text" and "Vytisknout".
- Both use the portions currently chosen in the detail.
- **Sdílet text**: `navigator.share({ text })` opens the share sheet; where it is missing or fails, the text goes to the clipboard and "Zkopírováno" shows. Content: `*Name*` (portions, prep time), "Suroviny:" with `•` bullets and notes, "Postup:" with numbered steps (amounts as plain scaled text), the source link. No tags, cook notes, photo or footer.
- **Vytisknout**: page `/recipes/[id]/print?portions=N`, outside the app layout, A4. Name, tags in small type, a small photo top right ("Bez fotky" toggle, photo on by default), two columns: ingredients with empty circles to tick by pen, numbered steps. "Poznámky na příště" in small type below. Footer: the Umai logo on the left, a QR code of the source link with its domain on the right (only when the recipe has a source). The page starts printing by itself and also has "Vytisknout" and a back link.
- The QR code is an SVG made on the server with `qrcode`, so no extra client JavaScript.

## Approaches

- Print: a separate page (chosen) vs `@media print` styles on the detail. The separate page can be designed for A4 and does not break when the detail changes.
- Share: share sheet with clipboard fallback (chosen) vs clipboard only. The share sheet goes straight to WhatsApp or Messages and still offers "Kopírovat".

## Left to the builder

Exact typography and spacing of the sheet; the share text helpers live in `lib/recipes/recipe-share-text.ts` with unit tests; an E2E test covers the print page and the menu items.
