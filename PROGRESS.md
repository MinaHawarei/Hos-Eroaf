# Port Progress

## Current state — 2026-11-24

- Active branch: `feature/port-old-logic`.
- Latest completed batch: `8309e045` (`match legacy listening transcript scoring`), following `d80ec03d` (`fix PHP behavior parity in legacy services`) and `957a61b3` (`restore legacy liturgical runtime`).
- Safety tag: `archive/before-logic-port` at the starting HEAD (`fc9120d5`). Backup ref: `backup/pre-logic-port-worktree` at that HEAD.
- Starting worktree already had 13,964 tracked deletions under `resources/content/` and 21 untracked archive paths. The archive directories `content-staging/` and `tools/extract/` have not been opened, searched, or modified. The deleted tracked paths remain untouched; the backup ref does not capture pre-existing worktree state.
- Read root reports, rejected integration history, and old PHP resolver/content/config/controller paths. A path/hash comparison verified all 456 live files in `resources/content/` are byte-identical to old `storage/content/`; the packaged copy also hashes identically.

## Completed in this pass

- Restored `src/` from the Electron migration baseline `846c4246`, removing the added family browser, index/sequence renderer, row adapter, and newer resolver behavior.
- Removed sequence/index IPC endpoints and content-manager loaders, the staging selection flag, and non-legacy category whitelist entries. Kept path validation, realpath checks, atomic writes, content hashing, seeding, ESM preload fixes, secondary windows, and sync IPC.
- Set manifest schema version to `2.0.0`; user files without a matching prior bundled hash are preserved and flagged rather than assumed untouched.
- Added synthetic userData seeding tests for stale rejected files, updated bundled files, preserved user edits, and an empty-bundle no-op.
- Added a content-reference test: all 366 Synaxarium files exist; configured missing liturgy files are enumerated as legacy skip fallbacks.
- Reworked the startup smoke to validate Electron preload/legacy IPC without index or sequence data; its current invocation times out before Electron emits a marker (see `STARTUP_DEBUG_REPORT.md`).
- Applied focused PHP compatibility fixes for `empty()`/scalar casts, null `isset()` handling, PHP `intdiv()` truncation, Arabic normalization of `"0"`, and legacy line-only search matching. Added synthetic branch tests, including search title false-positive rejection.
- Matched legacy listening transcript scoring: PHP-empty `"0"`, UTF-8 byte Levenshtein with a Unicode character-count denominator; catalog now records the search ordering/limit and listening thresholds/state transitions.
- Wrote `LOGIC_CATALOG.md` and `UI_DIFF_REPORT.md` with explicit remaining coverage gaps.
- Latest full gates: `npm test` 14 files / 58 tests; lint exits 0 with existing warnings; `npx tsc -b`, `npm run build`, `npx electron-builder --dir`, and `git diff --check` pass. Packaged content contains 456 files with zero hash differences from old `storage/content/`. Startup smoke remains timed out.

## Next actions

1. Continue the PHP-to-TS comparison for remaining services/controllers, configs, and UI/shared component diffs; port discrepancies and add branch-named tests.
2. Add real source-derived tests for any remaining PresentationController/ContentService missing-file, alternatives, and section-order decisions.
3. Diagnose the Electron startup smoke timeout; keep the pre-existing deleted tracked paths under `resources/content/` untouched.
4. Update reports and run all required gates before the next logical commit.

## Decisions

- The legacy PHP behavior wins where current code differs; no feast-index or sequence-file decisions are used.
- No old app runtime or output-comparison harness was used.
- If a userData file has no manifest hash proving it matches a prior bundle, preserve and flag it because user edits cannot be distinguished safely.

## Resume

Read this file and `git log --oneline --decorate -20`. Continue from `feature/port-old-logic`. Never inspect `content-staging/` or `tools/extract/`; never modify `resources/content/`.
