# ChefBook v2 — Personal Recipe Management

A bilingual (Greek/English), local-first recipe library PWA. The v2 build is a dependency-free browser application with IndexedDB persistence, revision checks, soft deletion, local snapshots, JSON backup/restore, image embedding, recipe scaling, allergens, linked sub-recipes, version history, ingredient aggregation and print-to-PDF.

## Run the application

Requirements: Node.js 20+ only when using the included local development server. The OCR import runs in the browser.

```bash
node server/server.mjs
```

Open http://localhost:4173. For use on another device, deploy the folder as a static site behind HTTPS (for example Netlify). PWA installation and offline shell caching require localhost or HTTPS.

The OCR import requires an internet connection to load Tesseract.js / PDF.js from jsDelivr; no API key or paid AI service is required. Supabase sync is required to share recipes across devices.

## Data safety

- Recipes are stored in IndexedDB database `ChefBookV2`.
- Existing MVP data in `ChefBookDB` is copied into v2 on first launch; the old database is not deleted or modified.
- Writes use IndexedDB transactions and update individual records; there is no clear-and-rewrite save path.
- Existing recipe edits use a revision check to detect stale concurrent edits from another tab.
- Recipe deletion is soft-delete (Trash); permanent deletion requires a second explicit confirmation.
- Each recipe edit is recorded in version history. Previous versions can be restored; JSON backups include version history.
- Automatic local snapshots are kept (up to 5). Snapshots are in the same browser profile and are not a substitute for exporting a backup off-device.
- JSON import validates the complete file before writing. It merges by recipe ID and keeps the newer timestamp. A snapshot is created before import.
- Images uploaded through the editor are embedded as data URLs and included in JSON backups. Maximum image size: 5 MB.
- Keep regular JSON backups outside this device. Browser storage can still be cleared or evicted by the operating system.

## Quantity scaling

The parser supports simple decimals, Greek decimal comma, Greek thousands separator, simple fractions (`1/2`), mixed fractions (`1 1/2`), Unicode fractions (`½`) and ranges (`2-3`). It retains unrecognized free-text quantities unchanged and reports that it could not safely scale them. The original recipe is never modified by scaling.

## Free recipe import (URL, OCR and text)

The import dialog accepts public recipe URLs, photos, PDFs and pasted text. For URLs it uses the free basic `r.jina.ai` Reader endpoint to fetch a public page and convert it to Markdown; no API key is required for basic use. The target page URL is sent to that third-party service, so do not use private or authenticated links. Availability and rate limits may change, and some sites block automated reading. The returned text is parsed locally by ChefBook. The import dialog extracts selectable PDF text with PDF.js and recognizes text in JPEG/PNG/WebP images (and scanned PDFs) with Tesseract.js in the browser. It does not use generative AI and does not require Anthropic credits or an API key. It needs internet access to download the open-source libraries and OCR language data. Text is processed in the browser; it is not uploaded to an AI provider. The parser is heuristic and may misidentify headings, quantities, units, or method steps. Always review the draft before saving. Supports images, PDFs up to 40 pages, and TXT files up to 25 MB. Pasted recipe text is also supported. URL extraction is best-effort: pages behind logins, paywalls, bot protection, or unsupported layouts may fail. In that case copy the recipe text into the text box or use a screenshot/photo. Jina Reader documents free basic URL reading without an API key; higher rate limits require a key.

## Static hosting

Upload the contents of this folder (the `index.html` must be at the published root) to a static HTTPS host such as Netlify Drop. Configure the published HTTPS domain in Supabase Authentication URL settings if email confirmation or recovery links are used. Open the hosted site, enter the same Supabase Project URL and public anon/publishable key, and sign in with the same account on every device. The app uses IndexedDB locally and Supabase for cross-device synchronization. Keep independent JSON backups. Free hosting and Supabase tiers have provider usage limits and may change.


## URL εισαγωγή και φωτογραφίες (v2.2.5)
Κατά την εισαγωγή από URL, το ChefBook προσπαθεί να βρει την κύρια φωτογραφία πρώτα στο Markdown της Jina Reader και μετά στα μεταδεδομένα εικόνας (Open Graph / Twitter) της HTML απόκρισης. Προσπαθεί να κατεβάσει την εικόνα, να τη συμπιέσει έως 5 MB και να την αποθηκεύσει μέσα στη συνταγή. Έτσι περιλαμβάνεται στα JSON backup και παραμένει διαθέσιμη offline. Αν η πηγή ή ο δωρεάν image proxy δεν επιτρέψει τη λήψη, εμφανίζεται προειδοποίηση και η φωτογραφία μένει ως εξωτερικός σύνδεσμος (άρα δεν είναι εγγυημένα offline). Ο εισαγωγέας διαχωρίζει την πρώτη ενότητα υλικών, την εκτέλεση, τις ενότητες σερβιρίσματος, τις συμβουλές και τις ετικέτες· δεν γεμίζει την περιγραφή με ολόκληρη τη σελίδα. Η εξαγωγή από ιστοσελίδες παραμένει best-effort και απαιτεί έλεγχο από τον χρήστη.
