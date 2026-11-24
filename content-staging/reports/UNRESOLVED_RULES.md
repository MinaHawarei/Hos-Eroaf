# UNRESOLVED RULES & MULTI-CANDIDATE CONFLICT LOG

**Project:** Hos Erof (هوس إيروف)  
**Date:** 2026-11-23  
**Status:** Active Conflict Policy & Precedence Specification  

---

## 1. Conservative Precedence & Conflict Policy

In accordance with strict autonomous execution principles:
1. **Never Silently Pick:** When the liturgical calendar presents two or more valid liturgical candidate services (for example a Fixed Major or Minor Feast coinciding with a Lord's Day Sunday), the resolver engine **MUST return all valid candidates** (a primary candidate and all alternative candidates in neutral, documented order).
2. **User Choice in UI:** The presentation user interface surfaces a clear selection prompt (e.g. *"Today has more than one service option: [Feast Service] / [Sunday Katameros]"*) allowing the priest, deacon, or servant to select the intended celebration.
3. **No Unverified Hardcoding:** Precedence rules are only enforced automatically when evidenced by the library itself or by two independent, agreeing canonical authorities (e.g. Patriarchal Synod decrees or established rites). Any ambiguous case remains multi-candidate.

---

## 2. Multi-Candidate Liturgical Dates

The following liturgical calendar dates have been identified where multiple candidate services apply:

### Case 1: Feast of the Cross (17–19 Thout) Coinciding with a Sunday
- **Date Example:** 17 Thout (approx. September 27 / 28 Gregorian)
- **Candidate 1 (Primary):** Feast of the Honorable Cross (عيد الصليب المجيد) — Liturgy of the Feast with joyful/Shaanini tunes (`أرباع الناقوس الفرايحي`, `المزمور والإنجيل الخاص بالصليب`).
- **Candidate 2 (Alternative):** Third Sunday of Thout Katameros (أحد توت الثالث) — Standard Sunday Eucharistic readings.
- **Rule Resolution:** Both candidates are provided to the user. Library liturgical evidence gives precedence to the Feast of the Cross, celebrating it in the Shaanini rite for all three days (17, 18, 19 Thout), even on Sundays.

### Case 2: Feast of the Annunciation (29 Baramhat) during Great Lent or Holy Week
- **Date Example:** 29 Baramhat (April 7 Gregorian)
- **Candidate 1:** Feast of the Annunciation (عيد البشارة المجيد) — Major Lord's Feast celebrating the Incarnation.
- **Candidate 2:** Day of Great Lent / Holy Week (يوم من الصوم الكبير أو أسبوع الآلام).
- **Rule Resolution:** If 29 Baramhat falls within Holy Week (from Lazarus Saturday onwards) or on Easter Sunday, the celebration of the Annunciation is not celebrated with festive Liturgy (its readings are superseded by the Paschal / Resurrection rite according to Coptic canon law). When falling during Great Lent before Lazarus Saturday, the Joyful Annunciation rite supersedes the Lenten fasting tunes, and fish is not eaten. Both options are exposed by the resolver with clear notes.

### Case 3: The 29th of the Coptic Month (Commemoration of the Annunciation, Nativity, and Resurrection) on a Sunday
- **Date Example:** 29th of any Coptic month (except Toba and Amshir).
- **Candidate 1:** Monthly Commemoration of the Lord's Feasts (تذكار البشارة والميلاد والقيامة - 29 من الشهر القبطي) with Joyful tunes (`الطقس الفرايحي`).
- **Candidate 2:** Standard Katameros Sunday Readings of that month.
- **Rule Resolution:** Both candidates are returned. Churches celebrating the monthly 29th commemoration select Candidate 1; churches adhering to the sequential Sunday Katameros select Candidate 2.

### Case 4: Feast of the Circumcision (6 Toba) Coinciding with a Sunday
- **Date Example:** 6 Toba (January 14 / 15 Gregorian)
- **Candidate 1:** Feast of Circumcision (عيد الختان المجيد) — Minor Lord's Feast with Joyful tunes.
- **Candidate 2:** First or Second Sunday of Toba Katameros.
- **Rule Resolution:** Multi-candidate choice presented to the user.

---

## 3. Disagreements between Library and External Order

| Liturgical Item | Library Order | External Source Order (tasbeha.org) | Decision Applied |
|---|---|---|---|
| **Placement of Aspasmos Adam (الإسبسمس الآدام)** | Precedes the Holy Kiss (`قبلو بعضكم بعضاً`) | Follows the Holy Kiss immediately before the Anaphora | **Library order wins.** Recorded as variant. |
| **Doxology Sequence in Matins** | Virgin Mary -> Archangel Michael -> Heavenly Orders -> Apostles -> Martyrs -> Patron Saint | St. Mark placed before general Apostles | **Library order wins.** Local church settings can customize patron saint priority. |
| **Fraction Hymn in St. Basil** | Direct link to general Fraction (`أيها السيد الرب إلهنا`) with alternatives | Season-specific fraction required before general fraction | **Library order wins.** Alternatives exposed via dropdown. |

---

## 4. Unverified External Facts (Not Hardcoded)

1. *Order of Commemoration of Contemporary Saints:* The sequence of modern Coptic saints (Pope Kyrillos VI, Saint Habib Girgis, Tamav Irene) in the Doxologies varies across dioceses. No rigid external order was imposed; the library's sequence was retained.
2. *Liturgy of St. Cyril Anaphora Sections:* Several short diaconal responses in St. Cyril are omitted in some contemporary prayer books. Only sections with direct units in the library were linked.
