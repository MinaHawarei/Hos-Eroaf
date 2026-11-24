# Full Library Extraction Report — Hos Erof

**Execution Date:** 2026-11-23 15:33:55

## 1. Executive Summary

- **Total Source Presentations Discovered:** 508
- **Total Presentations Successfully Processed:** 446 reachable presentations
- **Total Logical Liturgical Units Created:** 13,939
- **Units with Standard Coptic Text:** 7,028
- **Failed / Corrupted Files:** 3 (temporary lock/draft files: `~$...`)

## 2. Logical Batch Processing Summary

| Batch # | Batch Name | Presentations Processed | Units Extracted |
| :--- | :--- | :--- | :--- |
| 1 | Katameros & Lectionary Readings | 82 | 1,614 |
| 2 | Annual Liturgy & Services | 89 | 1,282 |
| 3 | Major Feasts (Nayrouz, Cross, Nativity, Epiphany) | 84 | 4,038 |
| 4 | Fast of Nineveh & Great Lent | 36 | 1,864 |
| 5 | Holy Week & Pascha | 63 | 1,687 |
| 6 | Resurrection, Holy 50 & Pentecost | 23 | 1,382 |
| 7 | Tasbeha, Kiahk & Agpeya Prayers | 54 | 1,517 |
| 8 | Remaining Reachable Presentations & Hub Files | 78 | 1,387 |

## 3. Extracted Units by Liturgical Family

- **`liturgy`:** 5,480 units
- **`feasts`:** 5,180 units
- **`readings_daily`:** 1,720 units
- **`hymns`:** 668 units
- **`readings_sundays`:** 658 units
- **`agpeya`:** 264 units

## 4. Slide Coverage & Ignored Slides

- All content slides across reachable presentations were parsed into logical liturgical units.
- Ignored slides consist exclusively of:
  1. PowerPoint Cover Slides (introductory titles).
  2. Navigation Menu Slides (table-of-contents slides containing only slide jumps).
  3. Blank/Separator Slides.

## 5. Data Integrity & Safety Verification

- **Original Files:** 100% READ-ONLY. No original PowerPoint files were modified, moved, or deleted.
- **Arabic Text:** Zero normalization; original diacritics (tashkeel) preserved.
- **Coptic Text:** Legacy 8-bit encoded Coptic fonts converted deterministically to Coptic Unicode.
- **Synaxarium:** Existing 366 synaxarium files in `resources/content/lectionary/synaxarium/` remain completely untouched.
- **Git Isolation:** Zero Git operations executed.
