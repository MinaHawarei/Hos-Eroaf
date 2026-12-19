import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const psalmodyDir = path.join(repoRoot, 'resources/content/psalmody');
const indexPath = path.join(psalmodyDir, 'index.json');
const index = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));

type UnitRef = { path: string; slot?: string };

function refsOf(rite: 'annual' | 'kiahk'): UnitRef[] {
  const books = index.rites[rite].books;
  const refs: UnitRef[] = [];
  const seen = new Set<string>();
  for (const key of ['vespers', 'midnight', 'morning', 'occasions']) {
    if (books[key]) refs.push(...books[key].units);
  }
  for (const day of Object.values(books.days) as any[]) refs.push(...day.units);
  for (const month of Object.values(books.difnar) as any[]) refs.push(...(Object.values(month.days) as UnitRef[]));
  // A Kiahk night reuses the annual morning and difnar decks; count each file once.
  return refs.filter((ref) => {
    if (seen.has(ref.path)) return false;
    seen.add(ref.path);
    return true;
  });
}

function readUnit(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(psalmodyDir, rel), 'utf-8'));
}

describe('psalmody content index', () => {
  it('covers the annual psalmody, the Kiahk psalmody and every day of the week', () => {
    expect(index.days).toHaveLength(7);
    for (const rite of ['annual', 'kiahk'] as const) {
      const books = index.rites[rite].books;
      expect(books.vespers.units.length).toBeGreaterThan(0);
      expect(books.midnight.units.length).toBeGreaterThan(0);
      expect(books.morning.units.length).toBeGreaterThan(0);
      for (let day = 0; day <= 6; day += 1) {
        expect(books.days[String(day)]?.units.length ?? 0).toBeGreaterThan(0);
      }
      for (let month = 1; month <= 13; month += 1) {
        expect(books.difnar[String(month)]).toBeDefined();
      }
    }
  });

  it('keeps the Saturday-night praise whole, with both Kiahk Saturday decks', () => {
    // تسبحة ليلة السبت الصابحة يوم الأحد: عرض السبت السنوي كامل، وفي كيهك
    // عرضا العشية ونصف الليل معًا.
    const annualSaturday = index.rites.annual.books.days['6'].units as UnitRef[];
    expect(annualSaturday.length).toBe(22);
    const kiahkSaturday = index.rites.kiahk.books.days['6'].units as UnitRef[];
    expect(kiahkSaturday.length).toBe(86);
    expect(kiahkSaturday[0].path).toContain('kiahk/day/6');
    expect(kiahkSaturday[kiahkSaturday.length - 1].path).toContain('kiahk/day/6');
  });

  it('has every referenced file on disk with a non-empty content array', () => {
    const missing: string[] = [];
    const empty: string[] = [];
    for (const rite of ['annual', 'kiahk'] as const) {
      for (const ref of refsOf(rite)) {
        const file = path.join(psalmodyDir, ref.path);
        if (!fs.existsSync(file)) {
          missing.push(ref.path);
          continue;
        }
        const unit = JSON.parse(fs.readFileSync(file, 'utf-8'));
        if (!Array.isArray(unit.content) || unit.content.length === 0) empty.push(ref.path);
      }
    }
    expect(missing).toEqual([]);
    expect(empty).toEqual([]);
  });

  it('records the source deck and slide range of every unit', () => {
    const broken: string[] = [];
    for (const rite of ['annual', 'kiahk'] as const) {
      for (const ref of refsOf(rite)) {
        const unit = readUnit(ref.path);
        const src = unit.source;
        const ok = src
          && typeof src.path === 'string'
          && typeof src.source_file === 'string'
          && Array.isArray(src.slides)
          && src.slides.length === 2
          && typeof src.unit_id === 'string';
        if (!ok) broken.push(ref.path);
      }
    }
    expect(broken).toEqual([]);
  });

  it('keeps every text verbatim against the staging unit it was copied from', () => {
    // لا نص مولَّد ولا معدَّل: كل وحدة مطابقة لوحدة content-staging التي نُقلت منها.
    const mismatched: string[] = [];
    for (const rite of ['annual', 'kiahk'] as const) {
      for (const ref of refsOf(rite)) {
        const unit = readUnit(ref.path);
        const stagingPath = path.join(repoRoot, unit.source.path);
        if (!fs.existsSync(stagingPath)) {
          mismatched.push(`${ref.path} (staging missing)`);
          continue;
        }
        const staging = JSON.parse(fs.readFileSync(stagingPath, 'utf-8'));
        const a = unit.content;
        const b = staging.content ?? [];
        if (a.length !== b.length) {
          mismatched.push(`${ref.path} (parts ${a.length} != ${b.length})`);
          continue;
        }
        const same = a.every((part: any, i: number) => {
          const other = b[i] ?? {};
          return JSON.stringify(part.text_ar ?? []) === JSON.stringify(other.text_ar ?? [])
            && JSON.stringify(part.text_co ?? []) === JSON.stringify(other.text_co ?? [])
            && JSON.stringify(part.text_ar_co ?? []) === JSON.stringify(other.text_ar_co ?? []);
        });
        if (!same) mismatched.push(`${ref.path} (text differs)`);
      }
    }
    expect(mismatched).toEqual([]);
  });

  it('uses a unique code for every unit', () => {
    const codes = new Set<string>();
    const duplicates: string[] = [];
    const seenFiles = new Set<string>();
    for (const rite of ['annual', 'kiahk'] as const) {
      for (const ref of refsOf(rite)) {
        if (seenFiles.has(ref.path)) continue;
        seenFiles.add(ref.path);
        const unit = readUnit(ref.path);
        if (codes.has(unit.code)) duplicates.push(unit.code);
        codes.add(unit.code);
      }
    }
    expect(duplicates).toEqual([]);
  });

  it('documents the one difnar gap in the source (بابه 1) instead of filling it', () => {
    // العرض المصدر لدفنار بابه يبدأ من يوم 2؛ اليوم الأول غير موجود فيه،
    // فلا يُخترع نص له ويُترك ظاهرًا ناقصًا.
    expect(index.rites.annual.books.difnar['2'].days['1']).toBeUndefined();
    expect(index.rites.annual.books.difnar['2'].days['2']).toBeDefined();
  });
});
