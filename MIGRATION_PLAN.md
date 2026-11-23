# Hos Erof Migration Plan: Laravel + Inertia -> Electron + Vite + React + TypeScript

## Executive Summary
This document outlines the complete migration plan for "Hos Erof" (Coptic liturgical presentation desktop application) from Laravel 11 + Inertia + React + NativePHP into a pure, offline-first Electron + Vite + React + TypeScript desktop application.

---

## 1. Inventory & Analysis of Old Project

### 1.1 Routes & Controllers Analysis
| Route | Controller / Handler | Purpose | Migration Strategy |
|---|---|---|---|
| `GET /` | `DashboardController::__invoke` | Resolves Coptic date, season, and day readings count; renders Dashboard. | Port to `src/core/calendar/` and `src/core/readings/`. Hook in renderer `useDayData()`. |
| `GET /presentation/lectionary/{dayKey}` | `PresentationController::lectionary` | Loads day lectionary & Synaxarium JSON, formats sections and slides with `ReadingLineAssembler`. | Port logic to `src/core/presentation/` + IPC content loading in Electron main. |
| `GET /presentation/liturgy` | `PresentationController::liturgy` | Resolves season/day configs (`annual.php`/`pentecost.php`), loads liturgy JSONs, builds slides. | Port config and assembler to `src/core/liturgy/` + IPC content loading. |
| `GET /presentation/search` | `PresentationController::search` | Searches lectionary and liturgy slides using `PresentationSearchService`. | Port search logic to `src/core/search/` executed via IPC in main process or cached in renderer. |
| `GET /presentation/mirror` | `PresentationController::mirror` | Displays mirror projection screen (receives state via `useSync`). | Render `MirrorComponent` via React Router (`/presentation/mirror`). |
| `GET /presentation/croma` | `PresentationController::croma_mirror` | Displays chroma-key green broadcast screen (receives state via `useSync`). | Render `ChromaMirror` via React Router (`/presentation/croma`). |
| `GET /admin/content` | `ContentManagerController::index` | Lists JSON content files by category (`liturgy`, `lectionary`, `hymns`, etc.). | Expose IPC `content:listFiles`, render `ContentManager` via React Router. |
| `GET /admin/content/{cat}/{file}` | `ContentManagerController::show` | Loads specific JSON file content for editing. | Expose IPC `content:readFile`, render `ContentManager`. |
| `POST /admin/content/store` | `ContentManagerController::store` | Creates a new JSON file in `userData/content/`. | Expose IPC `content:createFile`. |
| `POST /admin/content/update` | `ContentManagerController::update` | Updates existing JSON file in `userData/content/`. | Expose IPC `content:saveFile`. |
| `POST /admin/content/delete` | `ContentManagerController::destroy` | Deletes JSON file in `userData/content/`. | Expose IPC `content:deleteFile`. |
| `GET /settings` | `SettingsController::index` | Returns church settings and content version. | Stored in `localStorage` via typed wrapper `src/core/settings/`. |
| `POST /settings/church` | `SettingsController::update` | Saves church settings (bishops, patron). | Saved directly to `localStorage`. |
| `POST /listen/*` | `Api/ListeningController` | STT speech recognition slide advancement. | Port `MockSttProvider` and matching service to `src/core/stt/`. |
| `GET /day/{date}` | `Api/DayController` | JSON endpoint for readings by date. | Handled in-memory by `ReadingResolverService`. |
| `GET /search` | `Api/SearchController` | DB search endpoint. | Replaced by JSON search in `src/core/search/`. |
| `routes/settings.php` & Fortify | `Settings/*Controller`, `Auth/*` | Laravel authentication & user profiles. | **DROP**: Offline desktop liturgical app requires no user accounts. |

---

### 1.2 Services, Helpers, and Models
| Old PHP File | Purpose | Action / New Location |
|---|---|---|
| `app/Helpers/ArabicNormalizer.php` | Normalizes Arabic text (removes tashkeel, standardizes hamzas, tatweel, etc.) | Port to `src/core/utils/ArabicNormalizer.ts` (Pure TS). |
| `app/Support/ReadingLineAssembler.php` | Converts raw text arrays (`text_ar`, `text_co`, `text_ar_co`) to normalized lines. | Port to `src/core/presentation/ReadingLineAssembler.ts` (Pure TS). |
| `app/Services/CopticDateService.php` | Gregorian to Coptic date conversion, month names, verbal day numbers. | Port to `src/core/calendar/CopticDateService.ts` (Pure TS). |
| `app/Services/ReadingResolverService.php` | Calculates season and resolves day readings index. | Port to `src/core/readings/ReadingResolverService.ts` (Pure TS, TODO for future Katameros). |
| `app/Services/LiturgyConfigService.php` | Resolves liturgy sequence based on season & day name. | Port to `src/core/liturgy/LiturgyConfigService.ts` + configs to TS files. |
| `app/Services/PresentationSearchService.php`| Searches liturgy and lectionary JSON files. | Port to `src/core/search/PresentationSearchService.ts`. |
| `app/Services/ContentService.php` | Reads lectionary, synaxarium, and liturgy files. | Implemented in Electron main process (`electron/contentManager.ts`) + IPC. |
| `app/Services/ListeningSessionService.php` | Manages STT listening sessions. | Port to `src/core/stt/ListeningSessionService.ts`. |
| `app/Services/TranscriptMatchingService.php`| Matches spoken transcript against reading lines. | Port to `src/core/stt/TranscriptMatchingService.ts`. |
| `app/Services/TranscriptNormalizationService.php` | Cleans spoken transcripts. | Port to `src/core/stt/TranscriptNormalizationService.ts`. |
| `app/Services/Stt/MockSttProvider.php` | Mock provider for speech recognition. | Port to `src/core/stt/MockSttProvider.ts`. |
| `app/Models/*` (`ReadingDay`, `User`, etc.) | Eloquent models. | Convert data structures to TypeScript interfaces in `src/types/`. Drop DB models. |

---

### 1.3 React Pages & Components Analysis
| Old React File | Inertia / Laravel Dependencies | Action / New Location |
|---|---|---|
| `pages/Dashboard.tsx` | `usePage`, `router.visit`, `route('home')`, Inertia props | Convert to `src/renderer/pages/Dashboard.tsx`: use `react-router` and `useDayData` hook. |
| `pages/PresentationPage.tsx` | `usePage`, Inertia props, `presentation.search` route | Convert to `src/renderer/pages/PresentationPage.tsx`: use IPC for data & search, react-router params. |
| `pages/ContentManager.tsx` | `usePage`, `useForm`, `router.visit`, Inertia props | Convert to `src/renderer/pages/ContentManager.tsx`: use IPC `window.electronAPI.content.*`. |
| `pages/Settings.tsx` | `usePage`, `useForm`, `Cookies`, Inertia props | Convert to `src/renderer/pages/Settings.tsx`: use typed `localStorage` settings wrapper. |
| `pages/MirrorComponent.tsx` | `Head` from `@inertiajs/react` | Convert to `src/renderer/pages/MirrorComponent.tsx`: remove `Head`, use document.title. |
| `pages/ChromaMirror.tsx` | `Head` from `@inertiajs/react` | Convert to `src/renderer/pages/ChromaMirror.tsx`: remove `Head`, use document.title. |
| `pages/Reader.tsx` | Inertia props | Convert to `src/renderer/pages/Reader.tsx`. |
| `pages/Welcome.tsx` | Starter page | **DROP**. Default route is Dashboard. |
| `pages/auth/*` | Laravel Fortify auth pages | **DROP**. |
| `pages/settings/Password.tsx`, `Profile.tsx`, `TwoFactor.tsx` | User management | **DROP**. |
| `pages/settings/Appearance.tsx` | Theme selector | Merge / adapt into `Settings.tsx` or keep as sub-component. |
| `components/AppHeader.tsx` | `route()`, `usePage`, `Link` from Inertia | Replace `Link` with `react-router` `Link`, replace `route()` with static paths. |
| `components/AppSidebar.tsx` | `route()`, `Link` from Inertia | Replace with `react-router` links. |
| `components/SearchOverlay.tsx` | Axios to `/presentation/search` | Use IPC `window.electronAPI.search.query(...)`. |
| `components/SplitViewReader.tsx` | None | Copy to `src/renderer/components/SplitViewReader.tsx`. |
| `components/DateSelector.tsx` | Router visit on date pick | Update to invoke callback / react-router navigation. |
| `components/ui/*` | Radix UI components | Copy directly to `src/renderer/components/ui/`. |
| `layouts/HosLayout.tsx` | `usePage`, `Link` | Keep layout, replace Inertia links with `react-router`. |
| `layouts/app/*`, `layouts/AppLayout.tsx`| Inertia layout wrappers | Adapt to simple React layouts. |
| `layouts/auth/*` | Auth layouts | **DROP**. |
| `hooks/useSync.ts` | BroadcastChannel | Copy to `src/renderer/hooks/useSync.ts`. |
| `hooks/useExternalPresentation.ts`| `window.open` with routes | Adapt URLs to hash routes (`#/presentation/mirror`, etc.) and IPC window controls. |
| `utils/splitLargeSlides.ts` | DOM measurement / layout | Copy to `src/renderer/utils/splitLargeSlides.ts`. |
| `utils/ArabicKashida.ts` | Arabic typography | Copy to `src/renderer/utils/ArabicKashida.ts`. |

---

### 1.4 Content & Assets Strategy
- **Content Files**:
  - `storage/content/liturgy/*.json` (~80 files)
  - `storage/content/lectionary/*.json` (~10 files)
  - `storage/content/lectionary/synaxarium/*.json` (366 files)
  - `storage/content/hymns/*.json`
  - Seed directory in repository: `resources/content/`.
  - Electron main process on launch: copies bundled `resources/content/` to `app.getPath('userData') + '/content/'` if not present.
  - Runtime reading and editing: all operations target `userData/content/`.
- **Fonts**:
  - `public/fonts/*.ttf` (Abraam, Athanasius, Avva Marcos, Avva Shenouda, CS Avva Shenouda, CS New Athanasius)
  - Placed in `public/fonts/` for Vite and declared in `@font-face` in `src/renderer/index.css`.
- **Icons & Metadata**:
  - `public/icon.ico`, `public/icon.png`, `public/favicon.ico`, `public/apple-touch-icon.png`.
  - Used for window icon and installer packaging.

---

### 1.5 Architecture of Pure Electron + Vite App
```
Hos-Erof/
├── electron/
│   ├── main.ts             # Electron main process (window creation, IPC handlers)
│   ├── preload.ts          # contextBridge exposing typed window.electronAPI
│   ├── contentManager.ts   # Node fs operations for userData/content/
│   └── searchHandler.ts    # Main-process presentation search
├── src/
│   ├── core/               # Pure TypeScript business logic (no React/Electron)
│   │   ├── calendar/       # CopticDateService
│   │   ├── readings/       # ReadingResolverService
│   │   ├── liturgy/        # LiturgyConfigService, season configs
│   │   ├── presentation/   # ReadingLineAssembler
│   │   ├── search/         # Search algorithms, indexing
│   │   ├── settings/       # Typed localStorage settings store
│   │   ├── stt/            # MockSttProvider, Transcript services
│   │   └── utils/          # ArabicNormalizer
│   ├── renderer/           # React frontend
│   │   ├── assets/
│   │   ├── components/     # UI, layouts, dialogs
│   │   ├── contexts/       # DayContext, etc.
│   │   ├── hooks/          # useSync, usePresentation, etc.
│   │   ├── pages/          # Dashboard, PresentationPage, ContentManager, Settings, Mirrors
│   │   ├── services/       # Renderer data services calling IPC / localStorage
│   │   ├── types/          # All TypeScript definitions
│   │   ├── utils/          # splitLargeSlides, presentationLayout, TextPaginator
│   │   ├── App.tsx         # HashRouter setup
│   │   ├── index.css       # Tailwind 4 + custom liturgical theme & font declarations
│   │   └── main.tsx        # React mount
│   └── tests/              # Vitest test suite
│       ├── arabicNormalizer.test.ts
│       ├── copticDate.test.ts
│       ├── liturgyConfig.test.ts
│       ├── presentationSearch.test.ts
│       ├── readingLineAssembler.test.ts
│       └── splitLargeSlides.test.ts
├── resources/
│   ├── content/            # Bundled seed content (liturgy, lectionary, synaxarium, hymns)
│   └── icons/              # App icons
├── package.json            # Electron + Vite + React + Vitest dependencies
├── vite.config.ts          # Vite configuration with electron plugin / dual build
├── electron-builder.json5  # Packaging configuration for Windows NSIS & Linux
└── tsconfig.json
```

---

## 2. File-by-File Action Matrix

| Old File Path | Action | New File Path | Notes |
|---|---|---|---|
| `app/Helpers/ArabicNormalizer.php` | Convert to TS | `src/core/utils/ArabicNormalizer.ts` | Strict TS |
| `app/Support/ReadingLineAssembler.php` | Convert to TS | `src/core/presentation/ReadingLineAssembler.ts` | Strict TS |
| `app/Services/CopticDateService.php` | Convert to TS | `src/core/calendar/CopticDateService.ts` | Strict TS |
| `app/Services/ReadingResolverService.php` | Convert to TS | `src/core/readings/ReadingResolverService.ts` | Add TODO for Katameros |
| `app/Services/LiturgyConfigService.php` | Convert to TS | `src/core/liturgy/LiturgyConfigService.ts` | Strict TS |
| `config/liturgy/annual.php` | Convert to TS | `src/core/liturgy/configs/annual.ts` | Config data |
| `config/liturgy/pentecost.php` | Convert to TS | `src/core/liturgy/configs/pentecost.ts` | Config data |
| `config/church.php` | Convert to TS | `src/core/settings/defaultChurchConfig.ts` | Patrons list, etc. |
| `config/presentation.php` | Convert to TS | `src/core/presentation/presentationConfig.ts` | Font size, settings |
| `app/Services/PresentationSearchService.php` | Convert to TS | `src/core/search/PresentationSearchService.ts` | Strict TS |
| `app/Services/ContentService.php` | Move to Main | `electron/contentManager.ts` | Node.js fs implementation |
| `app/Services/ListeningSessionService.php` | Convert to TS | `src/core/stt/ListeningSessionService.ts` | Strict TS |
| `app/Services/TranscriptMatchingService.php` | Convert to TS | `src/core/stt/TranscriptMatchingService.ts` | Strict TS |
| `app/Services/TranscriptNormalizationService.php` | Convert to TS | `src/core/stt/TranscriptNormalizationService.ts` | Strict TS |
| `app/Services/Stt/MockSttProvider.php` | Convert to TS | `src/core/stt/MockSttProvider.ts` | Strict TS |
| `app/Http/Controllers/DashboardController.php` | Convert to Renderer Service | `src/renderer/services/dashboardService.ts` | Calls core logic |
| `app/Http/Controllers/PresentationController.php` | Convert to Renderer Service | `src/renderer/services/presentationService.ts` | Calls IPC & core logic |
| `app/Http/Controllers/ContentManagerController.php` | Move to Main IPC | `electron/ipcHandlers.ts` + `src/renderer/services/contentService.ts` | Typed IPC bridge |
| `app/Http/Controllers/SettingsController.php` | Convert to LocalStorage | `src/core/settings/settingsManager.ts` | LocalStorage wrapper |
| `resources/js/pages/Dashboard.tsx` | Adapt | `src/renderer/pages/Dashboard.tsx` | React Router + hooks |
| `resources/js/pages/PresentationPage.tsx` | Adapt | `src/renderer/pages/PresentationPage.tsx` | React Router + IPC |
| `resources/js/pages/ContentManager.tsx` | Adapt | `src/renderer/pages/ContentManager.tsx` | React Router + IPC |
| `resources/js/pages/Settings.tsx` | Adapt | `src/renderer/pages/Settings.tsx` | React Router + settings |
| `resources/js/pages/MirrorComponent.tsx` | Adapt | `src/renderer/pages/MirrorComponent.tsx` | Remove Inertia Head |
| `resources/js/pages/ChromaMirror.tsx` | Adapt | `src/renderer/pages/ChromaMirror.tsx` | Remove Inertia Head |
| `resources/js/pages/Reader.tsx` | Adapt | `src/renderer/pages/Reader.tsx` | Pure React |
| `resources/js/components/*` | Copy & Adapt | `src/renderer/components/*` | Replace Inertia imports |
| `resources/js/contexts/DayContext.tsx` | Copy & Adapt | `src/renderer/contexts/DayContext.tsx` | Context provider |
| `resources/js/hooks/*` | Copy & Adapt | `src/renderer/hooks/*` | Replace Inertia imports |
| `resources/js/utils/*` | Copy & Adapt | `src/renderer/utils/*` | TypeScript utils |
| `resources/js/types/*` | Copy & Adapt | `src/types/*` | TypeScript definitions |
| `resources/css/app.css` | Copy & Adapt | `src/renderer/index.css` | Tailwind + Coptic fonts |
| `public/fonts/*` | Copy | `public/fonts/*` | Font binary files |
| `public/icon.*` | Copy | `public/icon.*` & `resources/icons/` | App icons |
| `storage/content/*` | Copy | `resources/content/*` | Seed content for runtime |
| `version.json` | Copy | `version.json` | Version info |
| `tests/Feature/PresentationSearchTest.php` | Convert to Vitest | `src/tests/presentationSearch.test.ts` | Vitest suite |
| All PHPUnit Auth/User/Profile tests | Drop | - | Dropped with Laravel auth |
| Unit tests for core logic | Create | `src/tests/*.test.ts` | Split slides, Coptic calendar |
