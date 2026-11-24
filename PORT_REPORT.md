# Legacy Logic Port Report

## Coverage and code changes

| Legacy action/branch | Current TypeScript path | Test / status |
|---|---|---|
| Coptic JDN conversion and pre-epoch PHP integer division | `ReadingResolverService.gregorianToCoptic` | `legacyResolverBranches.test.ts` verifies truncation; `readingResolver.test.ts` and `goldenFixtures.test.ts` cover modern dates and golden values. |
| Coptic day index and Nasie | `ReadingResolverService.getCopticDayIndex` | `legacyResolverBranches.test.ts`: ordinary year end and Nasie days 1/6. |
| Easter and season offsets: Pentecost, Apostles fast, Holy Week, Great Lent, Jonah fast, Nativity fast, Jan 7, annual | `ReadingResolverService.calculateEaster` / `determineSeason` | `legacyResolverBranches.test.ts` covers boundaries and an unreachable Easter label branch; existing resolver tests cover DTO/season labels. |
| Annual/Pentecost configs and alleluia substitutions | `LiturgyConfigService.getConfig` | `liturgyConfig.test.ts` covers annual, Pentecost, Great Lent Sunday, Wednesday/Friday. Remaining individual config-entry and unknown-season branches need exhaustive tests. |
| Lectionary lookup, Holy Week file/key fallback, synaxarium inclusion, missing/empty sections, assembly ordering | `ContentManager.getLectionary`; `presentationDataLoader`; `ReadingLineAssembler` | Source comparison and synthetic branch tests cover the main fallbacks. Hash inventory found all 366 Synaxarium day files, 8 direct numbered lectionary files, and no combined Holy Week file; missing day files follow the source's direct Synaxarium fallback or produce an empty deck. |
| Liturgy scalar, alternative, lectionary config entries; variable substitution; fallbacks | `ContentManager.getLiturgy`; `presentationDataLoader` | Existing baseline tests cover config values and line assembly, not all file lookup branches. Full branch port/test work remains. |
| Search, listening/STT, settings, content manager listing | `SearchService`, `listeningService`, `settingsService`, Electron `ContentManager` | Existing unit tests cover Arabic normalization/search fixtures/settings; legacy threshold/ranking/session/list semantics are not yet exhaustively mapped. |
| Dashboard, date selector, presentation, reader, mirror/chroma UI | Restored Electron migration baseline pages and services | Static primary page diffs are documented in `UI_DIFF_REPORT.md`; shared component/CSS/UI parity is incomplete. |

`LOGIC_CATALOG.md` records primary source-derived decisions and cites old PHP line ranges. It is not yet an exhaustive action/branch specification. No implementation claim is made for branches listed as open above.

## Rejected system removal and archive refs

- `src/` was restored from Electron migration baseline commit `846c4246`, removing the post-baseline family browser, family/sequence/unit routes, index/sequence presentation loaders, row-schema adapter, row-aware renderer changes, and new resolver/feast-index behavior.
- Removed sequence/index IPC methods and loaders, `USE_CONTENT_STAGING`, rejected category entries, startup checks dependent on sequence content, and row migration/validation utilities. Staging-era audit reports were removed; archival directories were left untouched.
- Protected initial tracked deletions under `resources/content/` remain untouched. A path/hash-only comparison found 456 files in current `resources/content/` and 456 in old `storage/content/`, with zero path or SHA-256 differences. The previously reported “missing bundled data” was incorrect; the live legacy content tree is present and identical.
- Archive tag: `archive/before-logic-port` at `fc9120d5`. Backup ref: `backup/pre-logic-port-worktree` at `fc9120d5`. The backup ref captures the starting commit only; it cannot capture the pre-existing deleted content files or untracked archive tree.
- Reversion/cleanup commit: `957a61b3` (`restore legacy liturgical runtime`), based on migration baseline `846c4246`.

## UI parity differences

The restored dashboard retains the old labels/cards and current date/season/dayKey action. Inertia navigation/server props become hash routing and Electron IPC; cookies/server persistence become local settings; Electron opens and synchronizes secondary mirror/chroma windows. Laravel authentication pages remain omitted. See `UI_DIFF_REPORT.md` for inspected page-by-page differences and the remaining shared-component/CSS review.

## Seeding, userData and packaging

- Manifest format version is set to `2.0.0` at seeding. Existing files update only when a previous manifest hash proves they match the old bundle; edits or files without that proof are kept and flagged. Obsolete files are removed only when the manifest hash proves they were untouched.
- Empty bundled content is a no-op, preventing this checkout's pre-existing deletions from causing userData cleanup.
- Added synthetic tests that replace a tracked old file, remove tracked rejected index/sequence files, preserve and flag an edited file, and keep userData unchanged when no bundled JSON is available.
- `electron-builder.json5` packages only `resources/content` and `version.json`; the package contains 456 files, all hash-identical to old `storage/content/`. Neither source nor current bundle has a `content-version.json`; manifest version `2.0.0` is the seeding marker, and there was no legacy content-version file to bump.
- All 366 Synaxarium files exist; 8 direct numbered lectionary files exist; there is no combined `holy_week.json`. The current season configs reference 22 absent liturgy JSON files, which the old `ContentService` skips: `ابينشويس ايسوس`, `اخرسيتوس الصغيرة`, `اخرسيتوس الكبيرة`, `التراحيم`, `اونيم ناي`, `بخريستوس افطونف`, `بخريستوس بينوتي`, `بشفاعات والدة الإله `, `تين اناسطاسين`, `شيري تيف انسطاسيس`, `طوليثوس`, `طون سينا`, `قسمة الخماسين`, `قسمة القيامة`, `كاطاني خوروس`, `ليبون افكاف`, `مارo اتشاسف`, `مارين هوس`, `محير باتشويس`, `مرد المزمور`, `مرد انجيل الخماسين`, `يا كل الصفوف`. Their presence/skip behavior is asserted by `src/tests/contentReferences.test.ts`.

## Gates and remaining risks

- `npm test`: latest run before the new content-reference test was 13 files, 56 tests passed; the focused new test passes (2 assertions). Rerun all gates before the next commit.
- `npm run lint`: latest run passed (exit 0) with existing warnings.
- `npx tsc -b`: latest run passed.
- `npm run build`: latest run passed; Vite reports the existing large-chunk warning.
- `npx electron-builder --dir`: latest run passed.
- `npm run test:startup`: timed out after Vite compiled main/preload without an Electron startup marker; see `STARTUP_DEBUG_REPORT.md`.
- Old-install migration against an actual user profile, exhaustive logic parity, and full UI parity remain incomplete; see `BLOCKERS.md`. Content identity is hash-verified.

## Assumptions and manual checks

- Legacy PHP is authoritative. Where an install file has no matching manifest hash, preserve and flag it rather than assume it is untouched.
- No old app runtime or old/new output comparison was used.
- After the canonical bundled files and startup gate are available, manually check Divine Liturgy across annual/Pentecost/fast weekdays and alternatives; Katameros ordinary, Sunday/feast, Holy Week and Nasie/leap dates; dashboard/date selector; search/listening; content manager; mirror/chroma windows; and upgrade over an existing userData profile.
