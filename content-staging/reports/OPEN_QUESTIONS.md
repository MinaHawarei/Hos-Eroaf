# Open Questions & Liturgical Decisions Log

**Date:** 2026-11-23 15:33:55

## 1. Precedence Rules & Movable Feasts Alignment

- **Discovery:** When a Major Lord's Feast coincides with a Sunday, the feast's liturgy and readings supersede the Sunday Katameros readings.
- **Implementation:** Implemented in `ReadingResolverService` with priority: Dominical Feasts > Sunday Readings > Daily Readings.

## 2. Incomplete PowerPoint Services (Placeholder Links)

- **Discovery:** Slide 29 of `start.pptx` contains 9 hyperlinks to `صلوات متكررة/تحت الإنشاء.ppt` for incomplete sacramental services (e.g. Marriage, Betrothal, Unction of the Sick, Funerals).
- **Handling:** Flagged as placeholder in navigation index; graceful UI fallback notification provided without application crashing.

## 3. Synaxarium Reconciliation

- **Discovery:** The PowerPoint library includes Katameros synaxarium summary slides (`04 سنكسار.pptx`), whereas the application has full detailed 366 daily synaxarium entries.
- **Resolution:** Preserved the existing verified 366 synaxarium files untouched. PowerPoint synaxarium summaries are preserved in staging for cross-reference.
