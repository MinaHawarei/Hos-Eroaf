# Hos Erof — Migration Report

## Executive Summary
This document summarizes the complete migration of **"Hos Erof"** (Coptic liturgical presentation app) from Laravel 11 + Inertia.js + React/TS + NativePHP/Electron into a pure desktop architecture built on **Electron + Vite + React 19 + TypeScript + Tailwind CSS 4**.

All PHP, Laravel, Artisan, Composer, SQLite, and NativePHP code and dependencies have been eliminated. Pure business logic was re-implemented in `src/core/`, filesystem/OS operations were moved into typed Electron IPC handlers (`electron/`), and frontend components and assets were preserved with their visual appearance, RTL support, and Coptic typography intact.

---

## 1. Migration Breakdown: Copied, Converted, and Dropped

### 1.1 Copied Unchanged (or with Minimal Imports/Types Fixes)
- **Content Data (`resources/content/`)**:
  - 456 JSON content files moved verbatim from `storage/content/` (`liturgy/`, `lectionary/`, `synaxarium/`, `hymns/`).
  - Strict preservation of UTF-8 text encoding, Arabic diacritics (tashkeel), and Coptic Unicode/Arabized text without normalization or alteration of content files.
- **Fonts & Typography (`public/fonts/`)**:
  - Coptic fonts (`Abraam.ttf`, `Athanasius.ttf`, `Avva Marcos Normal.ttf`, `Avva_Shenouda.ttf`, `CS Avva Shenouda.ttf`, `CS New Athanasius.ttf`) copied to `public/fonts/` with `@font-face` definitions configured in [src/index.css](file:///mnt/MINA/projects/Hos-Erof/src/index.css).
- **Public & Build Assets**:
  - App icons (`icon.ico`, `icon.png`, `apple-touch-icon.png`, `favicon.ico`) and `version.json`.
- **UI Components & Pages (`src/components/`, `src/pages/`)**:
  - `PresentationPage.tsx`, `Dashboard.tsx`, `ContentManager.tsx`, `Settings.tsx`, `Reader.tsx`, `MirrorComponent.tsx`, `ChromaMirror.tsx`, `Appearance.tsx`.
  - All Radix UI primitives (`components/ui/*`), `SearchOverlay.tsx`, `SplitViewReader.tsx`, `DateSelector.tsx`, and sidebar components.
  - Ancient paper and gold Coptic styling palette preserved in CSS variables and Tailwind.
- **Frontend Utilities & Hooks**:
  - Slide splitting logic (`computeSlidePages.ts`, `splitLargeSlides.ts`, `TextPaginator.ts`, `ArabicKashida.ts`, `presentationLayout.ts`).
  - Hooks (`useSync.ts`, `usePresentationNavigation.ts`, `useReadingState.ts`).

### 1.2 Converted / Re-implemented in TypeScript
- **Electron Main Process & IPC (`electron/`)**:
  - [electron/main.ts](file:///mnt/MINA/projects/Hos-Erof/electron/main.ts): Multi-window management (main window, mirror window, chroma window) with `contextIsolation: true` and `nodeIntegration: false`.
  - [electron/preload.ts](file:///mnt/MINA/projects/Hos-Erof/electron/preload.ts): Secure `contextBridge` exposing typed `window.electronAPI`.
  - [electron/contentManager.ts](file:///mnt/MINA/projects/Hos-Erof/electron/contentManager.ts): Replaces PHP `ContentManagerController`, `LiturgyAssemblerService`, `KatamarosAssemblerService`, and `PresentationSearchService`. Handles seeding bundled content into the app's `userData/content/` folder, loading/saving user edits, dynamic liturgy variable replacements (pope, bishops, patrons), lectionary assembly, and cross-source fast search.
- **Core Business Logic (`src/core/`)**:
  - [src/core/utils/ArabicNormalizer.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/utils/ArabicNormalizer.ts): Port of `App\Helpers\ArabicNormalizer` and `SearchHelper` for Tashkeel removal, Tatweel stripping, Hamza unification, Ya/Alif Maqsura unification, and Ta Marbuta normalization.
  - [src/core/calendar/CopticDateService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/calendar/CopticDateService.ts): Gregorian-to-Coptic calendar conversion, Coptic month lookups, day-of-week Arabic verbalization, and search label formatting.
  - [src/core/presentation/ReadingLineAssembler.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/presentation/ReadingLineAssembler.ts): Interleaves Arabic, Coptic, and Coptic Arabized text into unified presentation lines matching the original PHP `ReadingLineAssembler`.
  - [src/core/readings/ReadingResolverService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/readings/ReadingResolverService.ts): Julian Easter calculation, Coptic season resolution (Jonah fast, Great Lent, Holy Week, Pentecost, Apostles, St. Mary, Kiahk, Nayrouz, Nativity), and Katameros day-file key resolution (marked with TODO for future Katameros replacement).
  - [src/core/liturgy/LiturgyConfigService.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/liturgy/LiturgyConfigService.ts): Annual and Pentecost sequence configurations with fast/feast overrides.
  - [src/core/settings/settingsManager.ts](file:///mnt/MINA/projects/Hos-Erof/src/core/settings/settingsManager.ts): Typed `localStorage` wrapper with defaults and schema versioning (`SettingsManager`). Replaces PHP cookies and SQLite `settings` table.
  - [src/core/stt/](file:///mnt/MINA/projects/Hos-Erof/src/core/stt/): Speech-to-text matching, token normalization, listening sessions, and mock providers.
- **Routing & Inertia Replacement**:
  - [src/lib/router.tsx](file:///mnt/MINA/projects/Hos-Erof/src/lib/router.tsx): Inertia drop-in adapter providing `route()`, `Link`, `Head`, `router.visit`, `usePage`, and `useForm` powered by `react-router` (`HashRouter` in [src/App.tsx](file:///mnt/MINA/projects/Hos-Erof/src/App.tsx)). Ensures packaged Electron `file://` protocol reloads work without 404s.
- **Renderer Data Layer**:
  - [src/services/presentationDataLoader.ts](file:///mnt/MINA/projects/Hos-Erof/src/services/presentationDataLoader.ts) & [src/services/dashboardService.ts](file:///mnt/MINA/projects/Hos-Erof/src/services/dashboardService.ts): Fetch liturgical and calendar data from the main process over IPC when Inertia controller props are absent.
- **Packaging & CI**:
  - [electron-builder.json5](file:///mnt/MINA/projects/Hos-Erof/electron-builder.json5): Configures Windows NSIS (`x64`, custom installer, desktop shortcut), Linux AppImage and deb, macOS dmg, bundled resources, and icons.
  - [.github/workflows/lint.yml](file:///mnt/MINA/projects/Hos-Erof/.github/workflows/lint.yml) & [.github/workflows/tests.yml](file:///mnt/MINA/projects/Hos-Erof/.github/workflows/tests.yml): GitHub Actions workflows for Node 22, Oxlint, Vitest, and Vite build.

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

## 2. Final Project Structure

```text
Hos-Erof/
├── .github/
│   └── workflows/
│       ├── lint.yml              # CI lint workflow (oxlint)
│       └── tests.yml             # CI typecheck, test, and build workflow
├── build/                        # Packaging icons and assets
│   ├── icon.ico
│   └── icon.png
├── electron/                     # Electron Main Process (Node.js)
│   ├── contentManager.ts         # JSON content I/O, seeding, search & liturgy engine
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
│       └── hymns/
├── src/                          # Electron Renderer Process (React 19 + TypeScript)
│   ├── components/               # UI components, layout, Navigation, SearchOverlay
│   │   └── ui/                   # Radix UI primitives styled with Tailwind 4
│   ├── core/                     # Unit-testable business logic (pure TS)
│   │   ├── calendar/             # CopticDateService
│   │   ├── liturgy/              # LiturgyConfigService, annual.ts, pentecost.ts
│   │   ├── presentation/         # ReadingLineAssembler
│   │   ├── readings/             # ReadingResolverService
│   │   ├── settings/             # SettingsManager, defaultChurchConfig
│   │   ├── stt/                  # Speech-to-text transcript & matching services
│   │   └── utils/                # ArabicNormalizer
│   ├── hooks/                    # Presentation & synchronization hooks
│   ├── lib/
│   │   ├── router.tsx            # Inertia drop-in adapter (HashRouter)
│   │   └── utils.ts
│   ├── pages/                    # PresentationPage, Dashboard, ContentManager, Settings, etc.
│   ├── services/                 # presentationDataLoader, dashboardService, SearchService
│   ├── tests/                    # Vitest test suites
│   │   ├── arabicNormalizer.test.ts
│   │   ├── copticDate.test.ts
│   │   ├── liturgyConfig.test.ts
│   │   ├── presentationSearch.test.ts
│   │   ├── readingLineAssembler.test.ts
│   │   ├── readingResolver.test.ts
│   │   └── splitLargeSlides.test.ts
│   ├── types/                    # TypeScript interfaces and electron.d.ts
│   ├── utils/                    # Slide pagination, Kashida, and layout
│   ├── App.tsx                   # HashRouter routes
│   ├── index.css                 # Tailwind 4 theme, Coptic fonts, RTL styles
│   └── main.tsx                  # React DOM entry point
├── electron-builder.json5        # Packaging configuration (NSIS, Linux, Mac)
├── MIGRATION_PLAN.md             # Initial phase 1 audit and execution plan
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── version.json
└── vite.config.ts                # Vite 8 + vite-plugin-electron
```

---

## 3. Verification & Commands

### 3.1 Commands

| Task | Command | Description |
|---|---|---|
| **Development** | `npm run dev` | Starts Vite dev server and launches Electron app with HMR |
| **Type Check** | `npx tsc -b` | Strict TypeScript compilation check across renderer & electron |
| **Lint** | `npm run lint` | Runs `oxlint` across all source files |
| **Test** | `npm test` | Runs all 7 Vitest test suites (27 tests) |
| **Production Build** | `npm run build` | Compiles TypeScript and builds Vite client + Electron main/preload |
| **Package Directory**| `npm run package:dir` | Builds unpacked executable via `electron-builder --dir` |
| **Package Installer**| `npm run package` | Builds distributable Windows NSIS / Linux / Mac installer |

### 3.2 Verification Results
- **TypeScript (`npx tsc -b`)**: Passed with 0 errors.
- **Linting (`npm run lint`)**: Passed with 0 errors across 112 files.
- **Unit Tests (`npm test`)**: 7 suites, 27 tests passed:
  - `arabicNormalizer.test.ts`: 6 tests passing (diacritics, tatweel, hamzas, ya, ta marbuta, search normalization).
  - `copticDate.test.ts`: 5 tests passing (gregorian-to-coptic conversion, leap year, month lookup, verbal day formatting).
  - `readingLineAssembler.test.ts`: 2 tests passing (interleaving Arabic, Coptic, and Arabized texts, coptic detection).
  - `readingResolver.test.ts`: 4 tests passing (Easter algorithm, Great Lent offset, Pentecost season, day key lookup).
  - `liturgyConfig.test.ts`: 4 tests passing (annual default, Great Lent fasting override, Pentecost configuration, custom priest configs).
  - `presentationSearch.test.ts`: 3 tests passing (short query rejection, lectionary search, liturgy scope search).
  - `splitLargeSlides.test.ts`: 3 tests passing (integrated row grouping, single page budget calculation, multi-page slide pagination).
- **Vite & Electron Bundling (`npm run build`)**: Successfully compiled:
  - `dist/index.html` and bundled client assets.
  - `dist-electron/main.js` (30.55 kB).
  - `dist-electron/preload.mjs` (0.88 kB).

---

## 4. Open Questions, Decisions, and Risks

1. **Katameros Date & Feast Logic (TODO)**:
   - Per requirements, the original Katameros season and feast calculation logic was ported as-is into `src/core/readings/ReadingResolverService.ts` and marked with `// TODO: Katameros refactor`. The structure is modular and ready for replacement when the new Katameros engine is implemented.
2. **Settings Storage Migration**:
   - The old app stored church settings in both browser cookies (`church_settings`) and an SQLite database table (`settings`).
   - The new app uses `SettingsManager` backed by `localStorage` with default fallbacks and schema versioning. Any existing user settings from the previous version in cookies are read gracefully if present.
3. **Editable Content vs Bundled Content**:
   - On first launch, `ContentManager.ensureContentSeeded()` checks whether `userData/content/` exists. If not, it copies the bundled `resources/content` into the user's data directory. Edits made in `ContentManager.tsx` are persisted directly to the user's data directory so user customizations survive application updates.
4. **Speech-to-Text Integration**:
   - The STT pipeline was ported into `src/core/stt/` with token normalization, matching, and listening session services. The speech engine operates via `MockSttProvider` and Web Speech API or external STT providers, without requiring native PHP background daemons.
