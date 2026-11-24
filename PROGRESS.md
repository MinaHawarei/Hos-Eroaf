# Port Progress

## Current state — 2026-11-24

- Active branch: `feature/port-old-logic`.
- Latest completed batch: `957a61b3` (`restore legacy liturgical runtime`).
- Safety tag: `archive/before-logic-port` at the starting HEAD (`fc9120d5`). Backup ref: `backup/pre-logic-port-worktree` at that HEAD.
- Starting worktree already had 13,964 tracked deletions under `resources/content/` and 21 untracked archive paths. Those directories have not been opened, searched, or modified. The backup ref therefore does not contain their working-tree state; keep the original workspace available for recovery.
- Read the root reports, the rejected integration history, and the core old PHP resolver/content/config/controller paths. Full controller/service/frontend branch catalog and byte-identical content verification remain open.

## Completed in this pass

- Restored `src/` from the Electron migration baseline `846c4246`, removing the added family browser, index/sequence renderer, row adapter, and newer resolver behavior.
- Removed sequence/index IPC endpoints and content-manager loaders, the staging selection flag, and non-legacy category whitelist entries. Kept path validation, realpath checks, atomic writes, content hashing, seeding, ESM preload fixes, secondary windows, and sync IPC.
- Set manifest schema version to `2.0.0`; user files without a matching prior bundled hash are preserved and flagged rather than assumed untouched.
- Added synthetic userData seeding tests for stale rejected files, updated bundled files, preserved user edits, and an empty-bundle no-op.
- Reworked the startup smoke to validate Electron preload/legacy IPC without index or sequence data; its current invocation times out before Electron emits a marker (see `STARTUP_DEBUG_REPORT.md`).
- Wrote `LOGIC_CATALOG.md` and `UI_DIFF_REPORT.md` with explicit remaining coverage gaps.
- Final gates: `npm test` 12 files / 51 tests pass; lint exits 0 with warnings; `npx tsc -b`, `npm run build`, and `npx electron-builder --dir` pass. The package contains only the configured `resources/content` path; current content directories are empty because of the pre-existing deletions. Startup smoke remains timed out.

## Next actions

1. Finish the PHP-to-TS comparison for all services/controllers, configs, and UI components; port any remaining differences and add branch-named tests.
2. Decide content recovery from the authoritative old `storage/content/` against the pre-existing missing current content. Do not change protected paths without reconciling the starting workspace state.
3. Complete content-reference and old-install upgrade tests; inspect packaged path behavior and ensure only legacy content ships.
4. Re-run `git diff --check`, then finish `PORT_REPORT.md` and commit the completed code/doc batch after the already-passing requested code gates.

## Decisions

- The legacy PHP behavior wins where current code differs; no feast-index or sequence-file decisions are used.
- No old app runtime or output-comparison harness was used.
- If a userData file has no manifest hash proving it matches a prior bundle, preserve and flag it because user edits cannot be distinguished safely.

## Resume

Read this file and `git log --oneline --decorate -20`. Continue from `feature/port-old-logic`. Never inspect `content-staging/` or `tools/extract/`; never alter `resources/content/` until the pre-existing deletions are reconciled with the authoritative source.
