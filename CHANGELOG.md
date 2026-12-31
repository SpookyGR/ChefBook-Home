## v2.2.8 — 31/12/2026
- Reads yield, preparation time and cooking time from recipe-page HTML/JSON-LD when Jina's Markdown omits the metadata header.
- Converts Schema.org ISO-8601 prepTime/cookTime values to readable Greek durations and keeps totalTime separate.
- Adds tests for JSON-LD metadata and visible page-header fallback.

## v2.2.7 — 31/12/2026
- Hardened recipe-tag parsing against Jina `Images:` blocks and inline image captions.
- Extracts preparation and cooking durations from recipe metadata (including Argiro header format).
- Uses a native modal confirmation dialog so delete/restore confirmations always appear above recipe dialogs.

# ChefBook v2.0.0

## Implemented
- Replaced destructive clear-and-rewrite persistence with transactional IndexedDB record writes.
- Added revision checks for stale edits across tabs and BroadcastChannel updates.
- Added soft delete, restore, permanent-delete confirmation and recipe version history.
- Added automatic local snapshots (up to five) and manual snapshots.
- Added strict JSON backup validation, merge-by-newest import and version-history backup.
- Added Greek/English UI, diacritic-insensitive search and comma/semicolon multi-term AND search.
- Added quantity scaling for fractions, mixed fractions, unicode fractions, ranges, units and Greek number conventions.
- Added recipe photos stored as data URLs and included in backup files.
- Added linked sub-recipes with cycle detection.
- Added EU 14-allergen manual tracking.
- Added ingredient aggregation and browser print-to-PDF.
- Added optional Supabase email/password auth and timestamp-based sync with RLS-backed table schema.
- Added server-side Anthropic AI recipe extraction endpoint for images, PDFs and pasted text; imports require human review.
- Added versioned service-worker cache, security headers and a dependency-free Node server.

## Verification
- `node --check app.js`: PASS
- `node --check core.js`: PASS
- `node --check server/server.mjs`: PASS
- `npm test`: 11 tests PASS
- Browser automation: not completed in this environment because Chromium navigation was blocked by the execution environment's administrator policy. Run manual UI checks on the target device before entering important recipes.

## External setup still required
- Supabase project credentials and schema application for cloud sync.
- Anthropic API key and model ID in server environment for AI import.
- HTTPS deployment for public multi-device/PWA use.


## 2.1.0 — 2026-12-31
- Replaced paid Anthropic-dependent recipe import in the UI with browser-side OCR and PDF text extraction using Tesseract.js and PDF.js.
- Supports image files, scanned/text PDFs (up to 40 pages), TXT and pasted text; no AI API key or credits required.
- Added Netlify static hosting instructions and CSP headers for the OCR/PDF libraries.
- OCR parsing is heuristic; user review remains mandatory. Browser UI/OCR flow still needs end-to-end testing on the user's actual devices.


## 2.2.0 — 2026-12-31

- Added recipe URL import using the free basic Jina Reader endpoint (`r.jina.ai`), with no API key.
- Kept browser OCR for photos and PDFs, plus pasted-text import.
- URL content is parsed locally into an editable recipe draft; the source URL is retained.
- Updated the PWA shell cache so deployed clients can load the new version.
- URL extraction is best-effort; sites with login, paywalls, bot protection, or unsupported layouts may fail.

## 2.2.1
- Fix misleading URL import error: network/proxy failures are now reported as URL-reader failures, not OCR-engine failures.


## 2.2.2
- Allow the Jina Reader host in Content-Security-Policy `connect-src` for URL recipe imports (Netlify headers and local server).

## 2.2.3
- URL import now asks Jina Reader for an image summary and automatically attaches the best available HTTPS recipe image to the review form.
- Recipe image is shown in the preview before saving; pages that expose no usable image continue to import without one.


## 2.2.4
- URL import now attempts to embed the discovered recipe image into the recipe as a data URL (up to 5 MB), so it is included in local storage and JSON backups.
- Image download first tries the original HTTPS image and then a resized JPEG through the public wsrv.nl image proxy; if embedding is blocked or unavailable, the importer clearly labels the photo as external.
- Added the image proxy to the browser Content-Security-Policy and refreshed the service-worker cache.
- Improved recipe parsing for pages such as Argiro, where quantities and ingredient names appear on separate lines; tips and serving headings are kept out of the method.
- Increased the JSON backup restore limit to 100 MB to accommodate multiple embedded recipe photos.


## 2.2.5
- Rebuilt URL recipe parsing around explicit recipe sections. Ingredient parsing stops before serving suggestions, equipment, video, method, tips and tags; cooking ingredients such as butter for the pan remain included.
- Extracts numbered method steps separately and stops before serving suggestions and tips; includes a conservative longest-numbered-block fallback if a reader strips the method heading.
- Prevents the entire webpage Markdown from being copied into the description.
- Extracts recipe category, cuisine and tags from the final TAGS section, and serving yield when explicitly present.
- Adds a second Jina Reader HTML response pass to look for Open Graph / Twitter image metadata when Markdown does not include an image URL, then attempts to embed the image (up to 5 MB).
- Adds full Argiro crepes regression tests: 7 ingredients, 9 method steps, tags/category/cuisine separation, and HTML image metadata extraction.


## v2.2.6 — 2026-12-31
- Fixed URL recipe tag parsing: stop at the Jina Reader `Images:` section and ignore `!image N` captions so image descriptions and related recipe titles are not imported as recipe tags.
- Expanded the Argiro crepes regression fixture with the image-caption block observed during real use.
- Bumped the service-worker cache name so browsers fetch the corrected parser.


## 2.2.9 — Μαζική διαχείριση συνταγών
- Προστέθηκε λειτουργία επιλογής/αποεπιλογής συνταγών στη βιβλιοθήκη.
- Προστέθηκε μαζική μεταφορά επιλεγμένων συνταγών στον κάδο.
- Προστέθηκε μαζική οριστική διαγραφή επιλεγμένων από τον κάδο.
- Προστέθηκε κουμπί «Άδειασμα κάδου» με επιβεβαίωση.
- Η μαζική οριστική διαγραφή δημιουργεί snapshot πριν την ενέργεια και συγχρονίζεται με Supabase όταν υπάρχει ενεργή σύνδεση.
