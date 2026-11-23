# Final Content Cleanup Report

## Outcome

Steps 2–8 were implemented in staging. Production content under `resources/content/` was left untouched because content validation, source coverage, and order checks still fail; the required NSIS installer could not be built on this Linux host. No backup or rollback tag was created because promotion did not occur.

## Defect counts before and after

Before counts are from `CLEANUP_AUDIT.md` over 13,951 legacy units. After counts are from 13,951 row-schema staged units and their source evidence; line-level values are not perfectly comparable because source extraction changes the atomic unit from array items to PPTX rows.

| Defect | Before | After / disposition |
|---|---:|---|
| Empty/junk rows | 0 explicitly empty in stored arrays | 66,022 source rows removed with sidecar reasons: 58,899 empty, 6,810 exact repeated title headers, 290 slide numbers, 20 navigation labels, 3 punctuation-only. Zero empty rows remain in schema validation. |
| Punctuation-only | 520 | 3 source rows removed; line-level punctuation is preserved and flagged where repair was not evidence-backed. 1,324 source rows have leading punctuation flags; 16,249 bracket-balance flags. |
| Single-word lines | 7,852 | 6,508 rows flagged for review; not auto-merged. |
| Navigation/slide number | 480 | 310 exact labels/numbers removed; repeated title headers removed only when exact and in title-named shapes. |
| Mixed language in fields | 11,406 Arabic-script items in legacy Coptic arrays; 0 Coptic-script items in Arabic arrays | 12,350 Arabic-script strings in `co` are now explicitly `language-field-script-mismatch`; 0 Coptic-script strings occur in `ar`/`arCo`. Ambiguous Arabic remains in `unresolved` with candidates. |
| Unequal parallel language arrays | 20,250 content blocks | No arrays are paired by index. 167,949 rows remain explicitly language-unresolved; 60,472 slide flags mark unresolved source layout/alignment. |
| Duplicate row IDs | Not measured in original audit | 0 after table cell coordinates were added to row identity. |
| Source provenance/coverage | Not measured | 12 units lack provenance. 423/508 graph files contain slides not consumed by provenance or listed with an explicit ignore reason; 4,825 slides remain uncovered. |

The source builder verifies each unit’s letters/marks/digits skeleton before and after every cleanup transform. Removed rows are logged in `content-staging/row-v2-source/provenance/removed-rows.json`. No liturgical text was copied from external sources or manually edited.

## Schema and migration

The staged v2 schema is `content-staging/liturgical-unit-v2.schema.json`. Each content block stores `rows`; every row has a stable ID, explicit `co`, `arCo`, or `ar` language fields, optional role/flags, and source coordinates. Ambiguous source strings use an explicit `unresolved` object rather than a guessed language. This prevents translation drift caused by independently zipped arrays.

`tools/migrate_rows.py` converts the legacy arrays without pairing by array index; each old string becomes a separate language-only row flagged `legacy-alignment-unresolved`. `src/core/content/rowContentAdapter.ts` provides the compatibility adapter, and `ReadingLineAssembler` consumes row objects directly. The ContentManager editor and IPC validation accept row content. Search uses the row-aware assembler. The existing userData upgrade path is covered by the old-install snapshot test: unchanged files update, new files seed, removed unmodified files are removed, and user-edited files are preserved and flagged.

The source-derived set is at `content-staging/row-v2-source/`. It contains 13,939 PPTX-rebuilt units plus 12 preserved units flagged for missing provenance. Validation succeeds for JSON schema, row content, and script-field checks; it reports exactly 12 missing-provenance errors.

## Navigation hierarchy

| Prior family / service entries | New parent | Home behavior |
|---|---|---|
| Liturgy of the Word, Offertory/Prothesis, Basil, Gregory, Cyril, faithful/catechumens, sacramental liturgy | Divine Liturgy (`divine-liturgy`) | One home entry; service sequences are nested. |
| Daily and Sunday readings | Katameros (`katameros`) | One home entry; day/reading families are nested. |
| Hymns and Midnight Praise | Tasbeha (`tasbeha`) | One home entry; sequence appears inside. |
| Agpeya hours | Agpeya (`agpeya`) | One home entry; hours are nested. |
| Feasts and Raising of Incense vespers/matins | Seasonal liturgical services (`liturgical-services`) | One home entry; services are nested. |

The index records `parent`, `order`, and `showOnHome`. Dashboard cards are driven by the index and only show top-level groups. The root PowerPoint menu has 205 links across 25 linked slides; hierarchy extraction is stored in `content-staging/root-navigation.json`.

## Order conformance

See [RITE_ORDER_REPORT.md](RITE_ORDER_REPORT.md) and `content-staging/row-v2-source/order-conformance.json`. The independent verifier reads the root and unit PPTX files directly.

- Pass: Liturgy of the Word (1/9).
- Fail: St. Basil, St. Gregory, Midnight Praise (backward slide ranges), plus placeholders and sacramental services (empty sequences) (5/9).
- Unverifiable: St. Cyril, Raising Incense Matins, Raising Incense Vespers (3/9), because root-menu links do not establish their sequence.
- Reconstructed row positions pass PPTX ordering in all nine sequences. Unit sequence order remains as provided by the source sequence data; no failed order was silently rewritten.

Allowed external order checks retrieved 2026-11-24:

- [St-Takla St. Basil Liturgy index](https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-002-index-El-Kodas-El-Basily.html): broad Basil service component order.
- [CopticChurch.net St. Basil Liturgy PDF](https://copticchurch.net/pdf/liturgy/liturgy_of_st_basil.pdf): broad offertory, catechumens, faithful grouping.

The two sources agree on broad stages. The PowerPoint remains authoritative. No external text was used.

## QUALITY_FLAGS summary

`content-staging/row-v2-source/QUALITY_FLAGS.json` contains 60,484 slide/unit records:

- 60,472: Arabic-script or legacy-language rows need source column evidence; translation pairing remains unresolved.
- 12: units have no source provenance and could not be reconstructed from PPTX.

Additional row-level flags include 6,508 single-word lines, 1,324 leading-punctuation cases, 16,249 bracket-balance cases, and 12,350 script mismatches in legacy-font Coptic rows. The coverage report is `content-staging/row-v2-source/coverage-conformance.json`; it lists files, reachability, unconsumed slide counts, and samples. Every row flag keeps source file/slide/shape/cell references where available.

## Gates and promotion

- `npm test`: pass, 14 files / 62 tests.
- `npm run lint`: pass; existing Oxlint warnings remain.
- `npx tsc -b`: pass.
- `npm run build`: pass.
- Row schema validation: pass except 12 missing-provenance errors.
- Coverage: fail, 423 source files / 4,825 slides unconsumed; 12 units lack provenance.
- Order: fail, 3 sequences fail and 3 are unverifiable.
- NSIS: failed after packaging because `wine` is absent (`spawn wine ENOENT`). No usable installer was produced.
- Production promotion: not performed. No backup or rollback tag was created.

## Conservative decisions

- Never pair old arrays by index.
- Keep Arabic-script `ar` versus `arCo` ambiguous until source layout resolves it.
- Remove only deterministic empty, punctuation-only, number, navigation, and exact title-header rows; preserve and flag uncertain punctuation, single words, brackets, and language/script mismatches.
- Keep library order over external references; leave contradictions and unsupported sequences flagged.
- Do not promote staging while any required gate fails.

## Verification and manual review

From the repository root:

```bash
python3 tools/extract/audit_content.py
python3 tools/migrate_rows.py
python3 tools/extract/source_evidence.py
python3 tools/extract/build_source_rows.py
node tools/validate_rows.mjs content-staging/row-v2-source --source-derived
python3 tools/extract/verify_coverage.py
python3 tools/extract/verify_order.py
npm test
npm run lint
npx tsc -b
npm run build
npx electron-builder --win nsis --x64
```

Review Divine Liturgy flow for each rite, Katameros for an ordinary day and a known feast (including leap-year/Nasie cases), Agpeya hours, and an old-install userData upgrade. Resolve the 60,472 source-layout/alignment flags and 12 provenance gaps, create explicit ignore reasons for any intentionally unused PPTX slides, then rerun every gate. Build the NSIS installer on Windows or a host with Wine before considering promotion.

### Runtime integration limit

The app staging loader currently reads `content-staging/row-v2`, the deterministic migration set. The source-derived `content-staging/row-v2-source` remains a review artifact: the current renderer does not display its unresolved row objects, so switching the loader would hide text. The source-derived set must not be promoted until language evidence is reviewed and unresolved rows are either resolved from PPTX layout or surfaced visibly as unclassified content, followed by real presentation smoke tests.
