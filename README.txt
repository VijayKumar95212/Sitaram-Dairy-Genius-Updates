SITARAM DAIRY GENIUS — PREMIUM DESKTOP RELEASE

Install:
1. Extract this ZIP.
2. Open the extracted folder in a terminal.
3. Run: npm install
4. Run: npm start
5. Windows installer/portable build: npm run dist

Changes in this build:
- Consistent premium green visual system, sidebar, card borders, and page transitions.
- Local SVG farm and dairy-product decorative artwork (works offline).
- Farmer lookup accepts code or name and suggests available farmers; farmer dropdown is refreshed.
- OCR scan preprocesses the uploaded image (grayscale/contrast/upscale) before recognition.
- OCR output is shown as editable row-by-row values; rows can be manually added and individually sent to the milk counter.
- Existing storage model and dairy calculations are retained.

Important:
- OCR is best-effort and must be checked by an operator before saving. It cannot guarantee accurate row/column recognition from every printed slip.
- OCR engine is loaded from a CDN on first use, so internet is needed for first scan.
- Please make a JSON backup before replacing an existing installation.
- The attached MP4 could not be decoded in this build environment (its MP4 index/moov atom was unavailable), so visual review used the two supplied screenshots and the existing application source.
- JavaScript syntax validation passed. A full Windows Electron runtime test was not available in this environment.


PREMIUM EDITION UPDATE
- Unified premium green theme across every page and section.
- Improved Farmer Code/Name resolution in fast entry.
- OCR scan flow is asynchronous and produces editable rows.
- Added verified multi-row OCR import into milk collection.
- Added cycle overview for all three 10-day periods.
- Added previous unpaid balance carry-forward during cycle generation.
- Existing database structure, farmer records, milk entries, products and settings are retained.
IMPORTANT: OCR requires internet on first load to download Tesseract.js language/runtime assets. Always verify OCR rows before bulk import. Back up existing data before replacing an installation.


DASHBOARD IMAGE VISIBILITY FIX
- Replaced hand-drawn animal icons with local high-resolution cow and buffalo image assets.
- Replaced emoji product placeholders with local product thumbnails.
- Dashboard gallery cards now use explicit visible backgrounds, dimensions, and image-fit rules.
- All image assets are bundled locally; no external image host is required.
- Dashboard theme, sidebar, and page navigation remain unchanged.


DECEMBER 25 QUALITY & SAFETY PATCH
- Hardened backup import and legacy-data migration so missing optional modules are initialized safely.
- Serialized desktop database writes to prevent overlapping saves from racing on one temporary file.
- Added opening farmer balance to the first generated 10-day payment cycle.
- Prevented payment entries that exceed the remaining cycle amount.
- Fixed stock reconciliation when editing a farmer product issue or customer product sale.
- Added date and non-negative rate checks to product issues and customer sales.
- Validated split UPI amount against the amount received.

QUALITY CHECKS PERFORMED IN THIS DELIVERY
- JavaScript syntax checks passed for the application, Electron main process and preload script.
- Static HTML/JavaScript reference audit passed: all 129 static getElementById references resolve to an HTML id.
- Static inline-handler audit passed: all inline event handlers resolve to declared functions or standard DOM methods.
- Packaged app execution and Windows installer build were not possible in this Linux build environment. The Windows Electron app must still be launched on a Windows PC for final device-level verification.

DATA SAFETY
- Desktop data is stored in the Windows app user-data folder.
- Automatic daily JSON backups are retained in Documents\SitaramDairyBackups (up to 30 dated copies).
- Before replacing an existing installation, export a JSON backup from Settings & Backup.
