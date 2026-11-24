# Liturgical Content Schema & Conversion Proposal (Phase 1)

**Application:** Hos Erof (Electron + React + TypeScript)  
**Date:** 2026-11-23  
**Status:** Implemented & Verified in Staging  

---

## 1.1 Logical Content Model

The PowerPoint presentations in the Hos Erof library structure liturgical material across consecutive visual slides for projector display. In the application architecture, however, liturgical texts are managed as **logical liturgical units**, not physical slides.

### Definition of a Logical Unit
A logical unit represents a discrete, coherent liturgical item:
- **One Reading:** (e.g. Gospel of Matins, Paul's Epistle to the Romans, Catholic Epistle, Acts, Psalm & Gospel of Liturgy).
- **One Liturgical Prayer / Litany:** (e.g. Prayer of Thanksgiving, Litany of the Sick, Litany of the Oblations, Commemoration of the Saints, Fraction).
- **One Hymn / Praise:** (e.g. Tenousht, Doxologies, Psali, Theotokia, Trisagion, Sherat, Aspasmos).
- **One Congregational / Deacon Response:** (e.g. Agios, Hiten ni-evkhi, Khen Efran, Amen Alleluia).
- **One Service Section:** (e.g. Baptismal anointing, Vesting of Priests, Washing of the Feet).

### Slide Merging Rules
When a hymn, prayer, or reading spans multiple slides:
1. **Title Matching:** Consecutive slides sharing the same title (e.g. `آبيناف شوبي`, `الهيتنيات`, `الذكصولوجيات`) or indicating continuation (e.g. `(تابع)`, `(...)`) are merged into a single logical unit.
2. **Structural Deduplication:** Repeated slide headers and navigational markers are stripped from the content body.
3. **Liturgical Repetition Preservation:** Meaningful textual repetitions (e.g. repeated refrains, Trisagion threefold praises) are strictly preserved.
4. **Speaker Roles:** Roles (`الكاهن`, `الشماس`, `الشعب`) are captured per segment and preserved in sequence.
5. **Intonation & Conclusion:** Stored as distinct properties (`intonation`, `conclusion`) on the unit, preserving rubric formatting.
6. **Provenance Tracking:** Original source file and slide index ranges are preserved separately in `content-staging/provenance/`.

The application's runtime pagination engine (`splitLargeSlides`) dynamically calculates and paginates logical units according to screen dimensions and font size, guaranteeing responsive display on all screens without hardcoding PowerPoint slide bounds.

---

## 1.2 Canonical JSON Structure

Every extracted unit file adheres to the following specification:

```typescript
export interface LiturgicalUnitJSON {
  schemaVersion: "1.0.0";
  id: string;               // Stable ASCII kebab-case ID, e.g. "readings-daily-thout-01-vespers-gospel"
  family: string;           // "readings_daily" | "readings_sundays" | "feasts" | "liturgy" | "hymns" | "agpeya" | "services"
  type: "reading" | "prayer" | "hymn" | "response" | "service";
  titles: {
    ar: string;             // Arabic title (mandatory)
    co?: string;            // Coptic Unicode title (if present)
    en?: string;            // English title (if present)
  };
  rubrics?: {
    ar?: string;            // Liturgical instructions/notes (e.g. "يقال بطقس الفرح")
    co?: string;
  };
  speaker?: string | null;  // Default speaker if uniform, or null if mixed
  style?: number;           // Presentation style flag (1 = standard)
  intonation?: string | null; // e.g. "يقال بلحن..."
  conclusion?: string | null; // e.g. "ختام اللحن..."
  has_coptic: boolean;      // True if Coptic text is present
  content: Array<{
    speaker?: string | null;
    text_ar?: string[];     // Arabic line paragraphs
    text_co?: string[];     // Coptic Unicode line paragraphs
    text_ar_co?: string[];  // Arabized Coptic (Mo'arrab) line paragraphs
    intonation?: string | null;
    conclusion?: string | null;
  }>;
  lines: Array<{
    id: number;
    lang_type: "arabic" | "coptic_arabized" | "coptic";
    text: string;
    speaker?: string | null;
  }>;
}
```

This hybrid schema satisfies both:
1. **Existing `ReadingLineAssembler` / `loadLectionaryPresentation`:** uses `content[i].text_ar`, `text_co`, `text_ar_co`.
2. **Direct Line Presentation:** uses `lines[i]` directly without re-assembly overhead.

---

## 1.3 Deterministic Naming & ID Convention

All identifiers and filenames use strictly lowercase ASCII kebab-case characters (`[a-z0-9\-]`).

### Transliteration / ID Mapping Table

| Liturgical Family | Directory Path | ID Format | Example |
| :--- | :--- | :--- | :--- |
| Daily Katameros | `readings/daily/` | `readings-daily-<month>-<day>` | `readings-daily-thout-01` |
| Sunday Katameros | `readings/sundays/` | `readings-sundays-<month>-<sun>` | `readings-sundays-paopi-sun-02` |
| Movable Feasts | `movable/<feast>/` | `movable-<feast>-<part>` | `movable-resurrection-vespers` |
| Liturgy | `liturgy/<service>/` | `liturgy-<service>-<section>` | `liturgy-basil-reconciliation` |
| Hymns & Tasbeha | `hymns/<category>/` | `hymns-<category>-<slug>` | `hymns-annual-apinau-shopi` |
| Agpeya | `agpeya/<hour>/` | `agpeya-<hour>-<part>` | `agpeya-matins-psalm-50` |
| Services | `services/<service>/` | `services-<service>-<part>` | `services-baptism-chrism` |

### Coptic Month Names Mapping
- `01` -> `thout` (توت)
- `02` -> `paopi` (بابه)
- `03` -> `hathor` (هاتور)
- `04` -> `kiahk` (كيهك)
- `05` -> `tobi` (طوبة)
- `06` -> `meshir` (أمشير)
- `07` -> `paremhat` (برمهات)
- `08` -> `paremoude` (برمودة)
- `09` -> `pashons` (بشنس)
- `10` -> `paoni` (بؤونة)
- `11` -> `epip` (أبيب)
- `12` -> `mesori` (مسرى)
- `13` -> `nasie` (النسيء)

---

## 1.4 Global Navigation Index

The browse tree is compiled into a single root index at `content-staging/navigation_index.json`:

```json
{
  "version": "1.0.0",
  "generated_at": "2026-11-23T15:20:00Z",
  "categories": [
    {
      "id": "readings-daily",
      "title_ar": "القطمارس اليومي",
      "children": [...]
    },
    {
      "id": "readings-sundays",
      "title_ar": "قطمارس الآحاد",
      "children": [...]
    },
    {
      "id": "feasts",
      "title_ar": "الأعياد السيدية والمناسبات",
      "children": [...]
    },
    {
      "id": "liturgy",
      "title_ar": "القداس الإلهي",
      "children": [...]
    },
    {
      "id": "tasbeha",
      "title_ar": "التسبحة والألحان",
      "children": [...]
    },
    {
      "id": "agpeya",
      "title_ar": "صلوات الأجبية",
      "children": [...]
    }
  ],
  "lookup": {
    "coptic_day": {
      "01-01": "readings-daily-thout-01",
      "01-02": "readings-daily-thout-02",
      ...
    },
    "coptic_sunday": {
      "01-1": "readings-sundays-thout-sun-01",
      ...
    },
    "feasts": {
      "nayrouz": "feasts-nayrouz-liturgy",
      "cross-thout-17": "feasts-cross-thout-17-liturgy",
      ...
    }
  }
}
```

---

## 1.5 Coptic Legacy Font Conversion

The conversion maps legacy 8-bit ASCII representations to Unicode standard Coptic (U+2C80..U+2CFF, U+03E2..U+03EF, U+0300 Combining Grave for Jenkim, U+0305 Combining Overline).
Details and empirical test cases are verified in `content-staging/reports/REVIEW_SAMPLES.md`.

---

## 1.6 Application Compatibility Analysis

### Compatibility with Existing TypeScript Types

1. **`ReadingLine` (`src/core/presentation/ReadingLineAssembler.ts`):**
   - Directly compatible. `lines` array contains `{ id, lang_type, text, speaker }`.
2. **`ReadingItem` (`src/core/presentation/ReadingLineAssembler.ts`):**
   - Directly compatible. `content` array elements contain `{ speaker, text_ar, text_co, text_ar_co, intonation, conclusion }`.
3. **`LiturgySection` (`src/types/liturgy.ts`):**
   - Directly compatible. Sections hold `readings` or `content` and optional `alternatives`.
4. **`PresentationData` (`src/services/presentationDataLoader.ts`):**
   - Compatible. Output feeds directly into `PresentationData.sections` and `PresentationData.slides`.
5. **Existing Synaxarium:**
   - Synaxarium files (`resources/content/lectionary/synaxarium/`) remain completely untouched.
   - Day resolution automatically loads the existing 366 synaxarium files alongside the newly extracted readings.
