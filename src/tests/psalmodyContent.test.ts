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

function allRefs(): UnitRef[] {
  const seen = new Set<string>();
  return [...refsOf('annual'), ...refsOf('kiahk')].filter((ref) => {
    if (seen.has(ref.path)) return false;
    seen.add(ref.path);
    return true;
  });
}

const corrections = new Map<string, string>();
{
  const correctionsPath = path.join(psalmodyDir, 'CORRECTIONS.tsv');
  if (fs.existsSync(correctionsPath)) {
    const stripKey = (line: string) => [...line]
      .filter((ch) => !'\u0300\u0301\u0304\u0305'.includes(ch))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    for (const raw of fs.readFileSync(correctionsPath, 'utf-8').split('\n').slice(1)) {
      if (!raw.trim()) continue;
      const [relPath, oldLine, newLine] = raw.split('\t');
      if (!relPath || !newLine) continue;
      corrections.set(stripKey(newLine), stripKey(oldLine ?? ''));
    }
  }
}

function readUnit(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(psalmodyDir, rel), 'utf-8'));
}

const copticChars = (text: string) => (text.match(/[\u2C80-\u2CFF\u03E2-\u03EF]/g) ?? []).length;
const arabicChars = (text: string) => (text.match(/[\u0600-\u06FF]/g) ?? []).length;

function partLines(part: any): string[] {
  return ['text_ar', 'text_ar_co', 'text_co']
    .flatMap((key) => (part[key] ?? []) as string[])
    .filter((line) => line.trim().length > 0);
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
    const annualSaturday = index.rites.annual.books.days['6'].units as UnitRef[];
    expect(annualSaturday.length).toBe(22);
    const kiahkSaturday = index.rites.kiahk.books.days['6'].units as UnitRef[];
    expect(kiahkSaturday.length).toBe(86);
  });

  it('has every referenced file on disk with a non-empty content array', () => {
    const missing: string[] = [];
    const empty: string[] = [];
    for (const ref of allRefs()) {
      const file = path.join(psalmodyDir, ref.path);
      if (!fs.existsSync(file)) {
        missing.push(ref.path);
        continue;
      }
      const unit = JSON.parse(fs.readFileSync(file, 'utf-8'));
      if (!Array.isArray(unit.content) || unit.content.length === 0) empty.push(ref.path);
    }
    expect(missing).toEqual([]);
    expect(empty).toEqual([]);
  });

  it('records the source deck and slide range of every unit', () => {
    const broken: string[] = [];
    for (const ref of allRefs()) {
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
    expect(broken).toEqual([]);
  });

  it('keeps every line of text verbatim against the staging unit it came from', () => {
    // The columns are sorted (see script_classifier.py) but not one character may change:
    // every non-empty line of the source must still be there, exactly as written.
    const mismatched: string[] = [];
    for (const ref of allRefs()) {
      const unit = readUnit(ref.path);
      const stagingPath = path.join(repoRoot, unit.source.path);
      if (!fs.existsSync(stagingPath)) {
        mismatched.push(`${ref.path} (staging missing)`);
        continue;
      }
      const staging = JSON.parse(fs.readFileSync(stagingPath, 'utf-8'));
      // Compared letter for letter: the content carries the mechanical Coptic mark
      // repair (tools/content/fix_coptic_marks.py) and the source deck does not, so
      // combining marks are dropped from both sides. No letter, word or space may differ.
      const strip = (line: string) => [...line]
        .filter((ch) => !'\u0300\u0301\u0304\u0305'.includes(ch))
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      // Documented corrections (from the Kiahk reference, with page and crop) are folded
      // back to the shipped wording before the comparison, so anything NOT in that file
      // still has to match the source deck letter for letter.
      const mine = unit.content
        .flatMap((part: any) => partLines(part))
        .map(strip)
        .map((line: string) => corrections.get(line) ?? line)
        .sort();
      const theirs = (staging.content ?? []).flatMap((part: any) => partLines(part)).map(strip).sort();
      if (JSON.stringify(mine) !== JSON.stringify(theirs)) {
        mismatched.push(`${ref.path} (text differs)`);
      }
    }
    expect(mismatched).toEqual([]);
  });

  it('puts every line in the column its own script belongs to', () => {
    const wrong: string[] = [];
    for (const ref of allRefs()) {
      const unit = readUnit(ref.path);
      for (const [partIndex, part] of unit.content.entries()) {
        for (const line of (part.text_ar ?? []) as string[]) {
          if (copticChars(line) > 0) wrong.push(`${ref.path} p${partIndex} arabic column holds Coptic: ${line.slice(0, 40)}`);
        }
        for (const line of (part.text_co ?? []) as string[]) {
          // The Coptic column may hold a symbol-only separator (✝ ✝), never Arabic prose.
          if (arabicChars(line) > 0 && copticChars(line) === 0) {
            wrong.push(`${ref.path} p${partIndex} coptic column holds Arabic: ${line.slice(0, 40)}`);
          }
        }
        for (const line of (part.text_ar_co ?? []) as string[]) {
          // A transliteration is Arabic script, sometimes carrying the Ⲑ separator mark.
          if (copticChars(line) > 3) {
            wrong.push(`${ref.path} p${partIndex} arabized column holds Coptic: ${line.slice(0, 40)}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('keeps the Arabic translation beside the Coptic line it translates', () => {
    // The three known worst cases: the translation and the transliteration used to share
    // the Arabic column, so the row pairing was wrong.
    const magmoa = readUnit('annual/midnight/012-tsbhh-nsf-allyl-almgma.json');
    const first = magmoa.content[0];
    expect(first.text_ar).toHaveLength(1);
    expect(first.text_ar[0]).toContain('إشفعي فينا');
    expect(first.text_ar_co[0]).toContain('آرى إبريس');
    expect(first.text_co[0]).toContain('Ⲁⲣⲓⲡ');

    const hos = readUnit('annual/midnight/003-tsbhh-nsf-allyl-alhws-alawl.json');
    const verse = hos.content[1];
    expect(verse.text_ar[0]).toContain('حينئذ سبح موسى');
    expect(verse.text_ar_co[0]).toContain('توتيه أفهوس');
    expect(verse.text_co[0]).toContain('Ⲧⲟⲧⲉ');

    const thamnah = readUnit('annual/day/0/012-ywm-alahd-alktah-althamnh.json');
    const verse2 = thamnah.content[0];
    expect(verse2.text_ar[0]).toContain('سبع مرات كل يوم');
    expect(verse2.text_ar_co[0]).toContain('شاشف إنسوب');
    expect(verse2.text_co[0]).toContain('Ϣⲁϣϥ');
  });

  it('uses a unique code for every unit', () => {
    const codes = new Set<string>();
    const duplicates: string[] = [];
    for (const ref of allRefs()) {
      const unit = readUnit(ref.path);
      if (codes.has(unit.code)) duplicates.push(unit.code);
      codes.add(unit.code);
    }
    expect(duplicates).toEqual([]);
  });

  it('documents the one difnar gap in the source (بابه 1) instead of filling it', () => {
    expect(index.rites.annual.books.difnar['2'].days['1']).toBeUndefined();
    expect(index.rites.annual.books.difnar['2'].days['2']).toBeDefined();
  });
});
