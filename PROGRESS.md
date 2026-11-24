# Port Progress

## Current state — 2026-11-24

- Active branch: `feature/port-old-logic`.
- Latest completed batch: `8309e045` (`match legacy listening transcript scoring`), following `d80ec03d` (`fix PHP behavior parity in legacy services`) and `957a61b3` (`restore legacy liturgical runtime`).
- Safety tag: `archive/before-logic-port` at the starting HEAD (`fc9120d5`). Backup ref: `backup/pre-logic-port-worktree` at that HEAD.
- Starting worktree already had 13,964 tracked deletions under `resources/content/` and 21 untracked archive paths. Those directories have not been opened, searched, or modified. The backup ref therefore does not contain their working-tree state; keep the original workspace available for recovery.
- Read the root reports, the rejected integration history, and the core old PHP resolver/content/config/controller paths. Full controller/service/frontend branch catalog and byte-identical content verification remain open.

## Completed in this pass

- Restored `src/` from the Electron migration baseline `846c4246`, removing the added family browser, index/sequence renderer, row adapter, and newer resolver behavior.
- Removed sequence/index IPC endpoints and content-manager loaders, the staging selection flag, and non-legacy category whitelist entries. Kept path validation, realpath checks, atomic writes, content hashing, seeding, ESM preload fixes, secondary windows, and sync IPC.
- Set manifest schema version to `2.0.0`; user files without a matching prior bundled hash are preserved and flagged rather than assumed untouched.
- Added synthetic userData seeding tests for stale rejected files, updated bundled files, preserved user edits, and an empty-bundle no-op.
- Reworked the startup smoke to validate Electron preload/legacy IPC without index or sequence data; its current invocation times out before Electron emits a marker (see `STARTUP_DEBUG_REPORT.md`).
- Applied focused PHP compatibility fixes for `empty()`/scalar casts, null `isset()` handling, PHP `intdiv()` truncation, Arabic normalization of `"0"`, and legacy line-only search matching. Added synthetic branch tests, including search title false-positive rejection.
- Matched legacy listening transcript scoring: PHP-empty `"0"`, UTF-8 byte Levenshtein with a Unicode character-count denominator; catalog now records the search ordering/limit and listening thresholds/state transitions.
- Wrote `LOGIC_CATALOG.md` and `UI_DIFF_REPORT.md` with explicit remaining coverage gaps.
- Latest follow-up gates: `npm test` 13 files / 56 tests pass; lint exits 0 with existing warnings; `npx tsc -b` and `npm run build` pass. `npx electron-builder --dir` passed after the prior code batch; this latest change is TypeScript-only. The package contains only the configured `resources/content` path, whose tracked files are missing from this checkout due to pre-existing deletions. Startup smoke remains timed out.

## Next actions

1. Continue the PHP-to-TS comparison for all services/controllers, configs, and UI components; port remaining differences and add branch-named tests.
2. Decide content recovery from the authoritative old `storage/content/` against the pre-existing missing current content. Do not change protected paths without reconciling the starting workspace state.
3. Complete content-reference and old-install upgrade tests; inspect packaged path behavior and ensure only legacy content ships.
4. Re-run `git diff --check`, record current gate results in `PORT_REPORT.md`, and commit this follow-up batch.

## Decisions

- The legacy PHP behavior wins where current code differs; no feast-index or sequence-file decisions are used.
- No old app runtime or output-comparison harness was used.
- If a userData file has no manifest hash proving it matches a prior bundle, preserve and flag it because user edits cannot be distinguished safely.

## Resume

Read this file and `git log --oneline --decorate -20`. Continue from `feature/port-old-logic`. Never inspect `content-staging/` or `tools/extract/`; never alter `resources/content/` until the pre-existing deletions are reconciled with the authoritative source.
