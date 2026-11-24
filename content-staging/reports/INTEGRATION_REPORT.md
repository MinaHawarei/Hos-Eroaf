# INTEGRATION REPORT: Application Integration & Runtime Architecture

**Generated At:** 2026-11-23  
**Project:** Hos Erof (هوس إيروف)  
**Status:** Integrated & Staged (Pending User Approval for Promotion)

---

## 1. Architectural Overview

The Hos Erof application is an Electron + React + TypeScript presentation engine designed for church liturgical display (supporting Main Display, Mirror Display, and Green-Screen / Chroma Key output).

To integrate the 13,939 extracted liturgical units from the PowerPoint library without breaking existing user content or data safety guarantees, the following integration points were implemented:

```mermaid
graph TD
    A[PowerPoint Library / Extracted Units] --> B[content-staging/]
    B --> C[navigation_index.json & Category Folders]
    C --> D[ContentManager - Electron Backend]
    D -->|IPC Bridge| E[preload.ts - Window Context]
    E -->|window.electronAPI.content| F[presentationDataLoader.ts - Frontend]
    F --> G[PresentationEngine / Slides UI]
```

---

## 2. Backend & IPC Integration

### 2.1 `electron/contentManager.ts`
- **Expanded Category Security Boundary:**
  Added newly extracted liturgical categories to `ALLOWED_CATEGORIES`:
  - `liturgy`
  - `lectionary`
  - `synaxarium`
  - `hymns`
  - `feasts`
  - `readings`
  - `readings_daily`
  - `readings_sundays`
  - `agpeya`
  - `movable`
  - `services`
- **Path Traversal & Symlink Protection:** All security checks (`..`, `\0`, path separator traversal, symlink verification) were preserved and applied to all new categories.
- **Navigation Index API:** Implemented `getNavigationIndex()` which loads `navigation_index.json` from the content directory with safe fallbacks to bundled and staging directories.
- **Unit Lookup API:** Implemented `getUnitById(unitId: string)` which locates units across all liturgical subdirectories with sanitized ID matching.

### 2.2 `electron/main.ts` & `electron/preload.ts`
- Registered IPC handlers:
  - `content:getNavigationIndex`
  - `content:getUnitById`
- Exposed typed methods via `window.electronAPI.content` in `electron/preload.ts`.

---

## 3. Frontend & Presentation Loaders

### 3.1 `src/types/liturgy.ts`
Defined standardized interfaces for the extracted units:
- `LiturgicalLine` (`id`, `lang_type`, `text`, `speaker`)
- `LiturgicalContentBlock` (`speaker`, `text_ar`, `text_co`, `text_ar_co`)
- `LiturgicalTitles` (`ar`, `co`, `en`)
- `LiturgicalUnitJSON` (full unit model matching `SCHEMA_PROPOSAL.md`)
- `LiturgicalNavigationIndex` & `LiturgicalNavigationItem`

### 3.2 `src/services/presentationDataLoader.ts`
Added runtime presentation conversion functions:
- `loadPresentationFromUnit(unit: LiturgicalUnitJSON, dayKey?: string): PresentationData`: Converts structured unit models directly into slides, sections, and intonation blocks.
- `loadUnitPresentation(unitId: string, dayKey?: string): Promise<PresentationData | null>`: Asynchronously fetches a unit via IPC and formats it for presentation rendering.

---

## 4. Distribution Packaging Verification

In `electron-builder.json5`:
- `extraResources` includes:
  ```json5
  {
    "from": "resources/content",
    "to": "resources/content",
    "filter": ["**/*"]
  }
  ```
- When content is promoted to `resources/content/`, all new categories will be automatically bundled into Windows NSIS and Linux AppImage/deb distributions.
