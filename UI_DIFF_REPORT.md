# UI Difference Report

Static comparison target: old `/mnt/MINA/projects/Hos_Erof2/New folder/Hos_Eroaf/resources/js` versus the Electron migration baseline, after removing the later family/index/sequence UI changes. No old app was run.

| Area | Difference from old app | Classification / current state |
|---|---|---|
| Routing and page props | Inertia routes and server props become `HashRouter` routes and renderer-side data loading. | Required by Electron; restored routes are dashboard, liturgy, lectionary, mirror, croma, content manager, settings, appearance, and reader. |
| Dashboard | Inertia navigation is replaced with the local router; dashboard date props are resolved in `dashboardService`; the legacy six action entries and labels remain. | Required plumbing; legacy cards restored. Date parsing/timezone parity is not proven (PHP Carbon parse/fallback versus JavaScript date construction). |
| Presentation page | PHP route props are loaded through Electron IPC; cookies become local settings; presentation layout, alternatives, speaker splitting and controls remain in the migrated page. | Required plumbing. Missing-file and season label/error behavior needs a complete PHP-to-TS audit. |
| Reader and listening | Server-provided reading sections become local route state and Electron content; the listening hook receives current section lines. | Required plumbing for offline mode; exact session/transcript branch parity remains unverified. |
| Search overlay | Local IPC replaces the throttled HTTP endpoint; presentation search UI remains. | Required transport change. Search threshold, ordering, normalization and snippets still need branch-level parity checks. |
| Content manager | Inertia forms become IPC file operations; Electron adds manifest status and restore-default action. | Required desktop storage path. File listing categories and edit/save error semantics need parity review. |
| Settings | Cookies/server update become local settings storage. Duplicate AppearanceTabs content was removed; standalone appearance route remains. | Required persistence change; defaults and church setting field parity need review. |
| Mirror/chroma | Inertia `Head` is replaced by the local document helper; Electron opens independent synchronized windows. | Required desktop window lifecycle; old display layout is retained. |
| Shared components/hooks | Router, storage, sync and listening integration are Electron-specific. | Required. A full line-by-line diff of all shared components, hooks, CSS and type files is not complete. |
| Authentication pages | Laravel/Fortify auth and account management are absent. | Intentionally omitted for the standalone desktop app. |
| CSS/fonts | Existing Tailwind classes, Arabic text and bundled fonts remain in the migrated renderer. | No intentional restyling identified in the inspected primary pages; exhaustive CSS/font diff is outstanding. |

The post-baseline dashboard family cards, service-sequence cards/routes, and content-family page were removed by restoring `src/` from commit `846c4246`. The legacy Katameros and Divine Liturgy links again carry the current dayKey, season, and day name. Exact old/new UI parity is not certified until the outstanding shared-component and CSS review is complete.
