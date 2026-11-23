# Cleanup Progress

## Current state (2026-11-24)

- Branch: `feature/content-cleanup` (based on commit `9fb24fd8`).
- Existing staging files are untracked and preserved. Production content has not been changed.
- Completed: measured initial staging audit (`CLEANUP_AUDIT.md`) and application gates (`npm test`, `npm run lint`, `npx tsc -b`, `npm run build`). NSIS was attempted and failed because `wine` is missing; no usable installer exists.
- Completed in this run: row-v2 schema/types/renderer adapter; deterministic legacy-to-row migration into `content-staging/row-v2`; schema/skeleton validator; data-driven hierarchy groups and home-card UI; root PPTX menu extraction; IPC validation for edits; row-aware ContentManager editor. Migration never pairs old arrays by index.
- Completed source evidence extraction for 486 provenance-referenced decks: 13,939 provenance records, 0 missing source mappings, 0 failed decks. The first run found 63 `.ppt` sources unresolved because the converter mapping was checked after the old file path; prioritizing the read-only conversion map fixed these in the retry.
- In progress: source row reconstruction (`tools/extract/build_source_rows.py`) and independent order/coverage checks. Twelve indexed units have no provenance and are preserved with unknown slide references/flags.
- Independent order check: 9 sequences evaluated, 3 pass, 3 fail, 3 unverifiable; row order remains unverified until source rows are built and linked to sequences.
- Decisions: do not infer alignment from parallel arrays; keep ambiguous content untouched and flagged; do not promote unless all content and application gates pass.

## Next actions

1. Finish source-evidence extraction, count corrupt/missing decks and unresolved language evidence.
2. Build source-derived row files and verify slide/row coverage, while keeping uncertainty flags.
3. Compare extracted sequences against root menu and source slide order; resolve only evidence-backed order.
4. Run app, schema, migration, test, build and packaging gates; promote only if every gate passes.

## External order facts recorded

- Retrieved 2026-11-24: St-Takla Basilica order index lists the Basil liturgy components in sequence (URL: `https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-002-index-El-Kodas-El-Basily.html`).
- Retrieved 2026-11-24: CopticChurch.net St. Basil reference book table of contents groups the service as Offertory, Liturgy of the Catechumens, then Liturgy of the Faithful and lists their sections (URL: `https://copticchurch.net/pdf/liturgy/liturgy_of_st_basil.pdf`).
- Both corroborate the broad service stages. The PowerPoint remains the order authority; no external sequence was used to reorder app data. Tasbeha recording tracks were not treated as a rite-order source.

## Resume commands

```bash
git status --short --branch
sed -n '1,240p' PROGRESS.md
python3 tools/extract/audit_content.py
python3 tools/migrate_rows.py
node tools/validate_rows.mjs
python3 tools/extract/root_navigation.py
python3 tools/extract/source_evidence.py
npm test && npm run lint && npx tsc -b && npm run build
```

## Step 3–6 execution update (2026-11-24)

- Extracted shape/paragraph/font/color/geometry evidence for 505 readable source decks (13,939 provenance-linked units). Three graph nodes failed opening: two are active `~$` lock files and one is a 7,954-slide `.ppsx`; a read-only temporary retyped copy opens in python-pptx, but this deck has no unit provenance and remains uncovered.
- Rebuilt PPTX-derived rows in `content-staging/row-v2-source`. The builder preserves exact source strings and verifies Unicode letters/marks/digits skeleton before and after each unit transform. It logs 66,022 removed empty/junk/header rows. Arabic-script runs remain unresolved rather than being guessed into `ar`/`arCo`.
- Current source build has 60,484 review flags across units/slides, including language/translation alignment uncertainty. Source rows without provenance are carried forward only with explicit flags. Promotion is blocked pending classification and full coverage.
- Added validator `--source-derived` mode so source rows are not incorrectly compared to legacy arrays; language-field mismatches now receive explicit flags. Source-derived validation rerun is in progress.
- Independent order verification: 9 sequences, 3 pass, 3 fail, 3 unverifiable. Row order is still unverifiable. Failing sequences: Basil, Gregory, Midnight Praise (backward Agpeya slide ranges). Unverifiable: Cyril, Raising Incense Matins, Raising Incense Vespers.
- Application gates are running: `npm test && npm run lint && npx tsc -b && npm run build`.

## Current next actions

1. Collect source-derived validator output and final app gate result.
2. Reattempt NSIS (`npx electron-builder --win nsis --x64`); record wine/toolchain result.
3. Produce coverage/order verification artifacts, finalize `BLOCKERS.md` and `FINAL_CLEANUP_REPORT.md`.
4. Commit completed code/data batches only after required tests/lint/tsc pass. Do not promote while any gate or content review blocker remains.

## Resume commands

```bash
git status --short --branch
python3 tools/extract/source_evidence.py
python3 tools/extract/build_source_rows.py
node tools/validate_rows.mjs content-staging/row-v2-source --source-derived
python3 tools/extract/verify_order.py
npm test && npm run lint && npx tsc -b && npm run build
npx electron-builder --win nsis --x64
```

## Step 6–9 gate results (2026-11-24)

- Completed source-row rebuild with table-cell row/column coordinates in IDs and provenance. Duplicate row IDs are 0; all nine service sequences pass row-position monotonicity checks.
- Source schema validation passes for all 13,951 units / 208,222 rows, except exactly 12 units missing provenance. Their content remains preserved and flagged.
- Independent direct-PPTX order check: 1 sequence passes, 5 fail (Basil, Gregory, Midnight Praise, and two empty sequences), 3 unverifiable (Cyril and both Raising Incense sequences). No order was changed without evidence.
- Coverage check fails: 423 of 508 source graph files have 4,825 unconsumed slides without explicit ignore reasons; 12 units lack provenance.
- `npm test` 14/14 files and 62/62 tests pass; `npm run lint`, `npx tsc -b`, and `npm run build` pass. Lint/build report warnings but no gate failures.
- NSIS retry reached installer generation and failed at Wine invocation (`spawn wine ENOENT`). No usable installer was produced.
- Completed `RITE_ORDER_REPORT.md`, `UNRESOLVED_RULES.md`, `BLOCKERS.md`, and `FINAL_CLEANUP_REPORT.md`. Promotion remains blocked; production unchanged.

## Next actions

1. Run the full tests/lint/tsc gates before each commit, then commit the schema/app/hierarchy/migration batch and source-derived evidence/data/report batch separately.
2. Keep `content-staging/pptx-evidence/` local and reproducible (ignored by git); regenerate with `python3 tools/extract/source_evidence.py` on resume.
3. No promotion or rollback tag until every content, order, coverage, manual smoke, and installer gate passes.

## Commit record and handoff

- `8c86f35c feat(content): migrate staged library to row schema` — row schema, deterministic legacy migration, app integration, hierarchy, and migrated staging dataset.
- `3ce60ff2 feat(content): rebuild source rows and record cleanup gates` — PPTX evidence/build tools, source-derived staging, coverage/order reports, and final documentation.
- Required pre-commit `npm test`, `npm run lint`, and `npx tsc -b` passed before each commit. The full production build also passed; NSIS failed on missing Wine.
- Existing untracked extraction inputs/intermediate folders under `content-staging/` were preserved and left out of these commits. `content-staging/pptx-evidence/` is reproducible and git-ignored.
- Resume only with the blockers in `BLOCKERS.md`; do not promote until all data, presentation, coverage, order, and installer gates pass.
- Runtime integration limit: the app staging loader remains on `content-staging/row-v2`. `row-v2-source` is deliberately not served because unresolved rows are not displayed by the current assembler; integrating it before resolving or visibly surfacing those rows would hide source text.
