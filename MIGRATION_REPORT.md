# Hos Erof — Migration Report

## Executive Summary
This document provides a comprehensive report of the migration of **"Hos Erof"** (Coptic liturgical presentation desktop application) from Laravel 11 + Inertia.js + React/TS + NativePHP/Electron into a pure desktop architecture built on **Electron + Vite + React 19 + TypeScript + Tailwind CSS 4**.

All PHP, Laravel, Artisan, Composer, SQLite, and NativePHP code and dependencies have been permanently removed. Pure business logic was re-implemented in pure TypeScript in `src/core/`, filesystem/OS operations were moved into typed Electron IPC handlers (`electron/`), and frontend components and assets were preserved with their visual appearance, RTL support, and Coptic typography intact.

---

## 1. Migration Breakdown: Copied, Converted, and Dropped

### 1.1 Copied Unchanged (or with Minimal Imports/Types Fixes)
- **Content Data (`resources/content/`)**:
  - 456 JSON content files moved verbatim from `storage/content/` (`liturgy/`, `lectionary/`, `synaxarium/`, `hymns/`).
  - Strict preservation of UTF-8 text encoding, Arabic diacritics (tashkeel), and Coptic Unicode/Arabized text without normalization or alteration of content files.
  - **Verification**: Exactly 456 of 456 files were verified via SHA-256 against `/mnt/MINA/projects/Hos_Erof2/New folder/Hos_Eroaf/storage/content/` with **100% byte-identical match (0 mismatches, 0 missing)**.
- **Fonts & Typography (`public/fonts/`)**:
  - Coptic fonts (`Abraam.ttf`, `Athanasius.ttf`, `Avva Marcos Normal.ttf`, `Avva_Shenouda.ttf`, `CS Avva Shenouda.ttf`, `CS New Athanasius.ttf`) copied to `public/fonts/` with `@font-face` definitions configured in [src/index.css](file:///mnt/MINA/projects/Hos-Erof/src/index.css).
- **Public & Build Assets**:
  - App icons (`icon.ico`, `icon.png`, `apple-touch-icon.png`, `favicon.ico`) and `version.json`.
- **UI Components & Pages (`src/components/`, `src/pages/`)**:
  - [PresentationPage.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/PresentationPage.tsx), [Dashboard.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/Dashboard.tsx), [ContentManager.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/ContentManager.tsx), [Settings.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/Settings.tsx), [Reader.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/Reader.tsx), [MirrorComponent.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/MirrorComponent.tsx), [ChromaMirror.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/ChromaMirror.tsx), [Appearance.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/settings/Appearance.tsx).
  - All Radix UI primitives (`src/components/ui/*`), `SearchOverlay.tsx`, `SplitViewReader.tsx`, `DateSelector.tsx`, and navigation components.
  - Ancient paper and gold Coptic styling palette preserved in CSS variables and Tailwind.
- **Frontend Utilities & Hooks**:
  - Slide splitting logic ([computeSlidePages.ts](file:///mnt/MINA/projects/Hos-Erof/src/utils/computeSlidePages.ts), [splitLargeSlides.ts](file:///mnt/MINA/projects/Hos-Erof/src/utils/splitLargeSlides.ts), [TextPaginator.ts](file:///mnt/MINA/projects/Hos-Erof/src/utils/TextPaginator.ts), [ArabicKashida.ts](file:///mnt/MINA/projects/Hos-Erof/src/utils/ArabicKashida.ts), [presentationLayout.ts](file:///mnt/MINA/projects/Hos-Erof/src/utils/presentationLayout.ts)).
  - Presentation hooks ([usePresentationNavigation.ts](file:///mnt/MINA/projects/Hos-Erof/src/hooks/usePresentationNavigation.ts), [useReadingState.ts](file:///mnt/MINA/projects/Hos-Erof/src/hooks/useReadingState.ts)).

### 1.2 Converted / Re-implemented in TypeScript
- **Electron Main Process & IPC (`electron/`)**:
  - [electron/main.ts](file:///mnt/MINA/projects/Hos-Erof/electron/main.ts): Multi-window management (main window, mirror window on external display, chroma window) with `contextIsolation: true`, `nodeIntegration: false`, and `setWindowOpenHandler` security restrictions.
  - [electron/preload.ts](file:///mnt/MINA/projects/Hos-Erof/electron/preload.ts): Secure `contextBridge` exposing typed `window.electronAPI`.
  - [electron/contentManager.ts](file:///mnt/MINA/projects/Hos-Erof/electron/contentManager.ts): Replaces PHP `ContentManagerController`, `LiturgyAssemblerService`, `KatamarosAssemblerService`, and `PresentationSearchService`. Implements content seeding, manifest tracking, category whitelisting, symlink traversal protection, atomic file writes, fast search indexing, and a `restoreDefault` action.
- **Core Business Logic (`src/core/`)**:
  - [src/core/utils/ArabicNormalizer.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/utils/ArabicNormalizer.ts): Port of PHP `App\Helpers\ArabicNormalizer` and `SearchHelper` for Tashkeel removal, Tatweel stripping, Hamza unification, Ya/Alif Maqsura unification, and Ta Marbuta normalization.
  - [src/core/calendar/CopticDateService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/calendar/CopticDateService.ts): Gregorian-to-Coptic calendar conversion, Coptic month lookups, leap-year calculations, and day-of-week Arabic verbalization.
  - [src/core/presentation/ReadingLineAssembler.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/presentation/ReadingLineAssembler.ts): Interleaves Arabic, Coptic, and Coptic Arabized text into unified presentation lines matching the original PHP `ReadingLineAssembler`.
  - [src/core/readings/ReadingResolverService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/readings/ReadingResolverService.ts): Julian Easter calculation, Coptic season resolution (Jonah fast, Great Lent, Holy Week, Pentecost, Apostles, St. Mary, Kiahk, Nayrouz, Nativity), and Katameros day-file key resolution.
  - [src/core/readings/DayKeyResolver.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/readings/DayKeyResolver.ts): Isolates dayKey generation in a standalone function with TODO for future Katameros logic refactoring.
  - [src/core/liturgy/LiturgyConfigService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/liturgy/LiturgyConfigService.ts): Annual and Pentecost sequence configurations with fast/feast overrides.
  - [src/core/search/ContentSearchService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/search/ContentSearchService.ts): Pure TypeScript search algorithms for liturgy, lectionary (handling both string arrays and object blocks), and synaxarium.
  - [src/core/settings/settingsManager.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/settings/settingsManager.ts): Storage-agnostic settings manager with injected `StorageAdapter` interface, default church configuration, and schema versioning.
  - [src/core/stt/](file:///mnt/MINA/projects/Hos-Erof/src/core/stt/): Speech-to-text transcript normalization, slide matching algorithms, listening sessions, and mock providers.
- **Renderer Data Layer & Services**:
  - [src/services/settingsService.ts](file:///mnt/MINA/projects/Hos-Erof/src/services/settingsService.ts): Concrete `browserStorageAdapter` implementation of `StorageAdapter` injecting `localStorage` into `SettingsManager`.
  - [src/services/presentationDataLoader.ts](file:///mnt/MINA/projects/Hos-Erof/src/services/presentationDataLoader.ts) & [src/services/dashboardService.ts](file:///mnt/MINA/projects/Hos-Erof/src/services/dashboardService.ts): Fetch liturgical, lectionary, and calendar data from the main process over IPC.
- **State Synchronization & Deduplication**:
  - [src/hooks/useSync.ts](file:///mnt/MINA/projects/Hos-Erof/src/hooks/useSync.ts): Dual-transport synchronization (BroadcastChannel + Electron IPC relay) with unique message UUIDs (`id`), monotonic sequence numbers (`seq`), a bounded seen-ID cache, and out-of-order rejection to eliminate duplicate and stale frame applications.
- **Routing & Inertia Replacement**:
  - [src/lib/router.tsx](file:///mnt/MINA/projects/Hos-Erof/src/lib/router.tsx): Inertia drop-in adapter providing `route()`, `Link`, `Head`, `router.visit`, `usePage`, and `useForm` powered by `react-router` (`HashRouter` in [src/App.tsx](file:///mnt/MINA/projects/Hos-Erof/src/App.tsx)). Ensures packaged Electron `file://` protocol reloads work without 404s.
- **Packaging & CI**:
  - [electron-builder.json5](file:///mnt/MINA/projects/Hos-Erof/electron-builder.json5): Configures Windows NSIS (`x64`, custom installer, desktop shortcut), Linux AppImage/deb, macOS dmg, bundled resources, and icons.
  - [.github/workflows/lint.yml](file:///mnt/MINA/projects/Hos-Erof/.github/workflows/lint.yml) & [.github/workflows/tests.yml](file:///mnt/MINA/projects/Hos-Erof/.github/workflows/tests.yml): GitHub Actions workflows for Node 22, ESLint, Oxlint, Vitest, and Vite build.
  - [.github/workflows/release.yml](file:///mnt/MINA/projects/Hos-Erof/.github/workflows/release.yml): GitHub Release workflow building Windows NSIS installer as primary target with automated release asset uploads.

### 1.3 Dropped and Why
| Component / Directory | Reason for Dropping |
|---|---|
| `vendor/`, `composer.*`, `artisan` | Eliminated all PHP runtimes; pure Node/Electron/TypeScript architecture. |
| `nativephp/` | NativePHP bundled PHP CGI / Electron bridges replaced with native Electron main process and `vite-plugin-electron`. |
| `database/migrations/`, SQLite db | Removed database dependency per instructions. Dynamic settings are stored in typed `localStorage`, content is in JSON files in `userData`. |
| `app/Http/Controllers/`, `app/Models/` | Replaced by TS services in `src/core/`, IPC handlers in `electron/`, and renderer data hooks. |
| Laravel config (`config/`) & Bootstrap | Laravel bootstrap framework dropped; replaced with Vite configuration. |
| Laravel Session / Cookie middleware | State is client-side in the renderer; settings persist via `SettingsManager`. |

---

## 2. Key Architecture Answers & Decisions

### 2.1 Date to dayKey Resolution in `ReadingResolverService`
In response to review question 8 (*"What does ReadingResolverService read to map a date to a dayKey?"*):
- `ReadingResolverService` does **not** query a database, seed file, or external index file.
- It performs mathematical Julian Day Number (JDN) conversions directly from Gregorian dates to Coptic dates:
  1. Computes the Coptic year, month (1–13), and day of the month.
  2. Calculates the absolute Coptic day index within the standard 365-day annual lectionary:
     $$\text{copticDayIndex} = (\text{month} > 12 ? 360 : (\text{month} - 1) \times 30) + \text{day}$$
  3. Formats the index with 3 zero-padded digits (e.g., `001` to `365`).
  4. This 3-digit `dayKey` directly maps to the corresponding bundled/user JSON file at `resources/content/lectionary/{dayKey}.json`.
- The calculation has been isolated into [src/core/readings/DayKeyResolver.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/readings/DayKeyResolver.ts) and marked with a `TODO` for future Katameros engine refactoring.

### 2.2 Content Verification and Seeding Strategy
- **Byte-Identical Verification**:
  - All 456 JSON files in `storage/content/` were compared using SHA-256 against `resources/content/`.
  - All 456 files are **100% byte-identical** (0 mismatches, 0 omissions).
- **Seeding and Update Strategy**:
  - On application startup, `ContentManager.ensureContentSeeded()` synchronizes bundled content into `userData/content/`.
  - A SHA-256 manifest (`content-manifest.json`) tracks each file's bundled hash and whether the file has been modified locally by the user.
  - **On Application Upgrade**:
    - If `userFileHash == manifest.bundledHash`: The file has not been edited by the user; it is safely updated to the new bundled version.
    - If `userFileHash != manifest.bundledHash`: The file has local user customizations; it is preserved as `userModified: true` without being overwritten.
  - **Restore Default Action**:
    - If a user wishes to revert local customizations, [ContentManager.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/ContentManager.tsx) displays a "Modified" badge and a "Restore Default" action in the editor toolbar, which invokes `content:restoreDefault` to safely restore the factory bundled JSON version.

### 2.3 IPC and Filesystem Security Hardening
The filesystem access in [electron/contentManager.ts](file:///mnt/MINA/projects/Hos-Erof/electron/contentManager.ts) has been hardened against common security vectors:
1. **Category Whitelist**: Restricted strictly to `liturgy`, `lectionary`, `synaxarium`, and `hymns`.
2. **Filename Sanitization**: Must end with `.json`, cannot be empty, and rejects null bytes (`\0`), path traversal tokens (`..`), and slashes (`/`, `\\`).
3. **Boundary Containment**: Evaluates `path.relative(canonicalBase, resolvedPath)` to verify the path does not escape the category directory.
4. **Symlink Traversal Prevention**: Uses `fs.realpathSync` to block symlink escapes.
5. **Atomic Writes**: Writes first to a `.tmp.<pid>.<time>` file before renaming to the destination path.
6. **JSON Validation**: Parses JSON before saving to ensure malformed data is never written to disk.

### 2.4 NativePHP Auto-Update Behavior
- The original NativePHP setup in `config/nativephp.php` had `updater.enabled = true` and `provider = 'github'`, which configured Electron's standard `electron-updater` package to pull releases from GitHub.
- In the new pure Electron architecture, this is configured cleanly via `electron-builder.json5` and `.github/workflows/release.yml`, allowing automated updates via GitHub Releases without PHP wrappers.

---

## 3. Technical Debt: Router Adapter Usage
To ensure zero regression and preserve existing React component code, an Inertia drop-in adapter was implemented in [src/lib/router.tsx](file:///mnt/MINA/projects/Hos-Erof/src/lib/router.tsx). The following **20 files** currently import from `@/lib/router` and represent known technical debt to be migrated to direct `react-router` hooks (`useNavigate`, `useLocation`, `<Link>`) in future cleanup:

1. [src/components/AppHeader.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/AppHeader.tsx)
2. [src/components/AppShell.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/AppShell.tsx)
3. [src/components/AppSidebar.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/AppSidebar.tsx)
4. [src/components/Breadcrumbs.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/Breadcrumbs.tsx)
5. [src/components/NavMain.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/NavMain.tsx)
6. [src/components/NavUser.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/NavUser.tsx)
7. [src/components/UserMenuContent.tsx](file:///mnt/MINA/projects/Hos-Erof/src/components/UserMenuContent.tsx)
8. [src/contexts/DayContext.tsx](file:///mnt/MINA/projects/Hos-Erof/src/contexts/DayContext.tsx)
9. [src/hooks/use-current-url.ts](file:///mnt/MINA/projects/Hos-Erof/src/hooks/use-current-url.ts)
10. [src/hooks/usePresentationNavigation.ts](file:///mnt/MINA/projects/Hos-Erof/src/hooks/usePresentationNavigation.ts)
11. [src/layouts/HosLayout.tsx](file:///mnt/MINA/projects/Hos-Erof/src/layouts/HosLayout.tsx)
12. [src/layouts/settings/SettingsLayout.tsx](file:///mnt/MINA/projects/Hos-Erof/src/layouts/settings/SettingsLayout.tsx)
13. [src/pages/ChromaMirror.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/ChromaMirror.tsx)
14. [src/pages/ContentManager.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/ContentManager.tsx)
15. [src/pages/Dashboard.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/Dashboard.tsx)
16. [src/pages/MirrorComponent.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/MirrorComponent.tsx)
17. [src/pages/PresentationPage.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/PresentationPage.tsx)
18. [src/pages/settings/Appearance.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/settings/Appearance.tsx)
19. [src/pages/Settings.tsx](file:///mnt/MINA/projects/Hos-Erof/src/pages/Settings.tsx)
20. [src/lib/router.tsx](file:///mnt/MINA/projects/Hos-Erof/src/lib/router.tsx) (adapter itself)

---

## 4. Final Project Structure

```text
Hos-Erof/
├── .github/
│   └── workflows/
│       ├── lint.yml              # CI lint workflow (ESLint + Oxlint)
│       ├── tests.yml             # CI typecheck, test, and build workflow
│       └── release.yml           # GitHub Release workflow for Windows NSIS
├── build/                        # Packaging icons and assets
│   ├── icon.ico
│   └── icon.png
├── electron/                     # Electron Main Process (Node.js)
│   ├── contentManager.ts         # JSON content I/O, seeding, manifest & search
│   ├── main.ts                   # App lifecycle, multi-window, and IPC dispatch
│   └── preload.ts                # Context bridge exposing window.electronAPI
├── public/                       # Static public assets
│   ├── fonts/                    # Coptic fonts (Abraam, CS New Athanasius, etc.)
│   ├── icon.ico, icon.png
│   └── favicon.ico
├── resources/
│   └── content/                  # 456 bundled liturgy & lectionary JSON files
│       ├── liturgy/
│       ├── lectionary/
│       │   └── synaxarium/
│       ├── hymns/
│       ├── sample_seeder_readings.json # Exported readings seeder data
│       └── content-manifest.json       # SHA-256 seeding manifest
├── src/                          # Electron Renderer Process (React 19 + TypeScript)
│   ├── components/               # UI components, layout, Navigation, SearchOverlay
│   │   └── ui/                   # Radix UI primitives styled with Tailwind 4
│   ├── core/                     # Unit-testable business logic (pure TS, zero UI/Electron imports)
│   │   ├── calendar/             # CopticDateService
│   │   ├── liturgy/              # LiturgyConfigService, annual.ts, pentecost.ts
│   │   ├── presentation/         # ReadingLineAssembler
│   │   ├── readings/             # ReadingResolverService, DayKeyResolver
│   │   ├── search/               # ContentSearchService
│   │   ├── settings/             # SettingsManager (storage-agnostic)
│   │   ├── stt/                  # Speech-to-text transcript & matching services
│   │   └── utils/                # ArabicNormalizer
│   ├── hooks/                    # Presentation & synchronization hooks (useSync)
│   ├── lib/
│   │   ├── router.tsx            # Inertia drop-in adapter (HashRouter)
│   │   └── utils.ts
│   ├── pages/                    # PresentationPage, Dashboard, ContentManager, Settings, etc.
│   ├── services/                 # presentationDataLoader, dashboardService, settingsService
│   ├── tests/                    # Vitest test suites (36 tests)
│   │   ├── fixtures/             # Golden PHP-derived test fixtures
│   │   ├── arabicNormalizer.test.ts
│   │   ├── copticDate.test.ts
│   │   ├── goldenFixtures.test.ts
│   │   ├── liturgyConfig.test.ts
│   │   ├── presentationSearch.test.ts
│   │   ├── readingLineAssembler.test.ts
│   │   ├── readingResolver.test.ts
│   │   ├── settingsManager.test.ts
│   │   └── splitLargeSlides.test.ts
│   ├── types/                    # TypeScript interfaces and electron.d.ts
│   ├── utils/                    # Slide pagination, Kashida, and layout
│   ├── App.tsx                   # HashRouter routes
│   ├── index.css                 # Tailwind 4 theme, Coptic fonts, RTL styles
│   └── main.tsx                  # React DOM entry point
├── electron-builder.json5        # Packaging configuration (NSIS, Linux, Mac)
├── eslint.config.js              # ESLint 9 configuration with architectural boundary enforcement
├── MIGRATION_PLAN.md             # Initial phase 1 audit and execution plan
├── MIGRATION_REPORT.md           # This document
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── version.json
└── vite.config.ts                # Vite 8 + vite-plugin-electron
```

---

## 5. Verification & Commands

### 5.1 Commands

| Task | Command | Description |
|---|---|---|
| **Development** | `npm run dev` | Starts Vite dev server and launches Electron app with HMR |
| **Type Check** | `npx tsc -b` | Strict TypeScript compilation check across renderer & electron |
| **Lint** | `npm run lint` | Runs `eslint src/core` (boundary rules) and `oxlint` across codebase |
| **Format** | `npm run format` | Runs Prettier to format source files |
| **Test** | `npm test` | Runs all 9 Vitest test suites (36 tests) |
| **Production Build** | `npm run build` | Compiles TypeScript and builds Vite client + Electron main/preload |
| **Package Directory**| `npm run package:dir` | Builds unpacked executable via `electron-builder --dir` |
| **Package Installer**| `npm run package` | Builds distributable Windows NSIS / Linux / Mac installer |

### 5.2 Verification Results
- **TypeScript (`npx tsc -b`)**: Passed with 0 errors.
- **Linting (`npm run lint`)**: Passed with 0 errors across all 118 files.
- **Unit Tests (`npm test`)**: 9 test suites, **36 tests passed (100%)**:
  - [src/tests/arabicNormalizer.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/arabicNormalizer.test.ts): 6 tests (diacritics, tatweel, hamzas, ya, ta marbuta, search normalization).
  - [src/tests/copticDate.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/copticDate.test.ts): 5 tests (gregorian-to-coptic conversion, leap year, month lookup, verbal day formatting).
  - [src/tests/readingLineAssembler.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/readingLineAssembler.test.ts): 2 tests (interleaving Arabic, Coptic, and Arabized texts, coptic detection).
  - [src/tests/readingResolver.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/readingResolver.test.ts): 4 tests (Easter algorithm, Great Lent offset, Pentecost season, day key lookup).
  - [src/tests/liturgyConfig.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/liturgyConfig.test.ts): 4 tests (annual default, Great Lent fasting override, Pentecost configuration, custom priest configs).
  - [src/tests/presentationSearch.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/presentationSearch.test.ts): 3 tests (short query rejection, lectionary search, liturgy scope search).
  - [src/tests/splitLargeSlides.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/splitLargeSlides.test.ts): 3 tests (pure function split testing without jsdom layout).
  - [src/tests/goldenFixtures.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/goldenFixtures.test.ts): 7 tests asserting exact byte-for-byte and object parity with outputs generated directly by the old PHP backend.
  - [src/tests/settingsManager.test.ts](file:///mnt/MINA/projects/Hos-Erof/src/tests/settingsManager.test.ts): 2 tests verifying storage-adapter injection and default settings persistence.
- **Production Bundling (`npm run build`)**: Successfully compiled:
  - `dist/index.html` and bundled client assets.
  - `dist-electron/main.js` (36.28 kB).
  - `dist-electron/preload.mjs` (1.15 kB).
