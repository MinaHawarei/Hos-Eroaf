# Content Runtime Debug Report

Branch: `codex/debug-content-runtime` (created from `feature/content-integration`). No liturgical JSON text was hand-edited. The pre-existing untracked `content-staging/` extraction artifacts were retained; generated sequences were changed only through `tools/extract/build_sequences.py`.

## End-to-end flow and findings

### Liturgy button

Before: Dashboard `navigateToLiturgy` → `/presentation/liturgy?season=…&dayKey=…` → `PresentationPage` → `loadLiturgyPresentation` → `window.electronAPI.content.getLiturgy` → `ContentManager.getLiturgy` → old `LiturgyConfigService` season/day-name config and legacy `liturgy/*.json` files → `ReadingLineAssembler` → slide objects → `splitLargeSlides` / `useSlideSplitter` → React presentation page.

The new `loadSequencePresentation` was disconnected from this action and had no route. The dashboard now opens `/presentation/sequence/liturgy_st_basil`; HashRouter resolves this route to `PresentationPage`, which uses `getSequence` and `getUnitById` via preload/IPC, then `loadPresentationFromUnit`, `ReadingLineAssembler`, and the existing slide splitting/rendering path.

### Katameros button

Before: Dashboard → `/presentation/lectionary/:dayKey` → `loadLectionaryPresentation` → `getLectionary` → `ContentManager.getLectionary` → legacy `lectionary/NNN.json` and legacy Synaxarium fallback → `ReadingLineAssembler` → slide splitting/rendering. New `readings_daily` and `readings_sundays` were never consulted by this route. The dashboard now opens `/content/readings_daily`, whose list is loaded from `navigation_index.json` and whose unit links use `/presentation/unit/:unitId` → `getUnitById` → unit slide builder → React presentation.

The index currently contains only three `coptic_days` keys and an empty `coptic_sundays` map; the extracted reading units do not provide a complete date-to-unit mapping. The resolver computes dates and candidate services but does not consume this index, and the sequence evaluator is not wired as a date-aware reading assembler. I did not guess or create these liturgical mappings. Date-specific Katameros selection therefore remains an identified integration gap; use the family browser to present extracted units until an evidenced mapping is available.

### Other families / UI

Dashboard now reads the family keys/items from `getNavigationIndex()` and renders family entry cards dynamically. Every card links to `/content/:family`; the page reads the same index and links every unit to `/presentation/unit/:unitId`. This replaces the old Agpeya/hymn/psalm links that incorrectly routed into the legacy day-based lectionary path. Content Manager's file list now includes the `sequences` category alongside its existing content categories.

The family index contains per-unit `title_ar`, but no family-level Arabic title. Current family cards use the first item's Arabic title as a displayed label, with the family key as fallback. This limitation is retained explicitly rather than fabricating a family title. Search overlay remains on the existing legacy search scopes; search integration with all indexed unit families is not complete.

## Hypotheses and evidence

| Hypothesis | Result | Evidence |
|---|---|---|
| a. Stale `userData/content` seeding | Partly confirmed | `ensureContentSeeded` copies new files and replaces unmodified files when a prior manifest is present, and preserves edits. It did not clean obsolete unmodified files. Added cleanup that deletes only files absent from the new bundle whose current hash still equals the recorded bundled hash. Added an upgrade test for added, replaced, customized, and removed files. Unknown old files absent from the prior manifest are deliberately retained. |
| b. IPC whitelist/path rules | Ruled out as cause for current flat indexed families | `ALLOWED_CATEGORIES` already included all six indexed families (`agpeya`, `feasts`, `hymns`, `liturgy`, `readings_daily`, `readings_sundays`). `getUnitById` accepts indexed flat IDs and sequence APIs are separate. Nested unit paths are not supported by the current id schema. |
| c. Old loaders/configs and sequence IDs | Confirmed | Primary dashboard actions used legacy loaders; no route used the new sequence loader. Regression coverage resolves every sequence's concrete IDs through the real content manager. |
| d. Schema mismatch / skipped placeholders | Partly confirmed | Representative real units build non-empty slides through `loadPresentationFromUnit`. Sequence generator emitted some `unit_id: null` slots as `available`; the loader skipped these silently. Generator now labels non-dynamic unresolved slots `missing` with a technical reason. Typed dynamic slots remain unassembled by the current runtime. |
| e. Resolver | Confirmed and fixed (calendar conversion); date-to-deck mapping remains incomplete | `CopticDateService.jdnToCoptic` put the leap day in year 4 of each cycle while the project rule and standard Alexandrian formula put it in years where `year % 4 === 3`. Its `copticToJDN` and inverse cycle were inconsistent at Nasie boundaries. Corrected the Julian-day conversion and added leap/Nasie round trips. The previous golden values for 2023/2024 boundaries disagreed with the standard calendar and were updated; the [standard formula](https://sources.debian.org/src/texlive-base/2026.20261111-1/texmf-dist/tex/luatex/lua-calendrica/calendrica-coptic-ethiopic.lua/) and [Diocese calendar dates](https://ukmidcopts.org/coptic/calendar/) support the correction. The resolver still cannot map all dates to extracted reading units because the index lacks complete associations. |
| f. Swallowed errors / loading UI | Confirmed for practical failure visibility | Presentation load errors previously reached `console.error` and then an empty-deck screen with no cause. New sequence/unit failures show a readable error state and opt-in diagnostic logging. Legacy content APIs still contain catch-and-null paths. |
| g. Routing | Confirmed | HashRouter had no sequence, unit, or family browse routes. Added these routes and wired the new loaders. |
| h. Packaged build paths | Ruled out for content presence/path | `electron-builder --dir` completed. `extraResources` placed content under `release/linux-unpacked/resources/resources/content`, including navigation index and Agpeya unit. Production lookup includes `process.resourcesPath/resources/content`, matching that location. No live packaged Electron GUI launch was possible here. |
| i. Staging vs production content | Dev-only risk confirmed | `USE_CONTENT_STAGING` selects `content-staging` as both source and active content; otherwise production seeds from bundled `resources/content`. Staging artifacts were untracked and may be ahead/different from promoted production. No automatic sync occurs. |

## Changes

- Added family browser and unit/sequence routes; wired dashboard actions to current content APIs.
- Added dynamic family cards from the navigation index and fixed obsolete family links.
- Added upgrade cleanup for removed, unchanged bundled files; user-modified files remain.
- Corrected generator output for unresolved non-dynamic sequence slots and regenerated affected sequences/manifests.
- Added integration tests against the real resource directory for every indexed ID, representative non-empty family decks, sequence IDs/placeholders, all three concrete liturgy decks, seeding upgrades, and family UI route coverage.
- Added `HOS_CONTENT_DIAGNOSTICS=1` logging: main-process lookups are logged to stdout; renderer presentation outcomes are appended to `<Electron userData>/content-diagnostics.log`.

## Verification

- `npm run package:dir` completed successfully. Verified bundled navigation index and Agpeya JSON at `release/linux-unpacked/resources/resources/content`.
- A headless Electron GUI smoke test could not run because `xvfb-run` is unavailable in this environment.
- Integration tests use real JSON files and the real `ContentManager`; sequence presentation tests simulate the renderer IPC facade with the real file reader.
- Date-based Katameros decks for ordinary days, Sundays, feasts, leap-year, and Nasie cannot be asserted as correct with current content metadata: the checked-in index lacks complete calendar associations. The resolver itself remains covered by existing calendar/resolver tests.
- Final required gates passed: `npm test` (14 files, 60 tests), `npm run lint` (exit 0; existing Oxlint warnings remain), and `npx tsc -b` (exit 0). Two broad legacy search tests use 20-second timeouts because the promoted 5,461-file liturgy corpus makes repeated full-directory parsing exceed the former 5-second timeout. No tests or lint rules were disabled.

## Manual verification

1. Start dev normally and click **عرض القداس**. Expect the St. Basil sequence to open with populated slides.
2. Click **القطمارس**. Expect a list of extracted daily reading units; select one and expect Arabic/Coptic slides. This is family browsing, not date-filtered selection yet.
3. Open `/content/readings_sundays` and select a Sunday unit; verify its content renders.
4. Open the dashboard's dynamically generated Agpeya family card, select a unit, and expect a populated slide deck.
5. For date behavior, compare the legacy date picker and extracted families for today and a known feast/Sunday; record the desired exact extracted unit associations because the index currently has no complete mapping.
6. To capture diagnostics in dev, launch with `HOS_CONTENT_DIAGNOSTICS=1 npm run dev`, reproduce the issue, then send `<Electron userData>/content-diagnostics.log` (on Linux usually under `~/.config/Hos Erof/`). Main lookups also print `[content]` records to the launching terminal.
7. To check upgrades, install/run over an existing user profile containing an older content manifest. Confirm new indexed units appear, unchanged user edits survive, and removed untouched sequence/unit files no longer remain. The automated upgrade fixture already checks these rules.
