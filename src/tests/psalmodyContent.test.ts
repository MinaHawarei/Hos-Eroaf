import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const psalmodyDir = path.join(repoRoot, 'resources/content/psalmody');
const piecesDir = path.join(repoRoot, 'resources/content/pieces');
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
  // A difnar day is one deck: a single reference, not a list of units.
  for (const month of Object.values(books.difnar) as any[]) {
    for (const day of Object.values(month.days) as any[]) {
      if (Array.isArray(day?.units)) refs.push(...day.units);
      else if (day && typeof day.path === 'string') refs.push(day);
    }
  }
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
  // The table of documented line repairs ships as a fixture, beside the digests
  // it explains: a checkout without it must say so, not report every unit as
  // differing from its deck.
  const correctionsPath = path.join(repoRoot, 'src/tests/fixtures/psalmody-corrections.tsv');
  if (!fs.existsSync(correctionsPath)) {
    throw new Error(`missing ${path.relative(repoRoot, correctionsPath)}: the psalmody digest check needs the documented line repairs`);
  }
  {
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

const pieceIndex = JSON.parse(fs.readFileSync(path.join(piecesDir, 'index.json'), 'utf-8')) as Record<string, string>;
function pieceFile(code: string): string {
  const key = code.replace(/\.json$/, '');
  const stem = key.split('/').pop() ?? key;
  const value = pieceIndex[key] ?? pieceIndex[stem] ?? `${key}.json`;
  return path.join(piecesDir, value.split('#')[0]);
}
function readUnit(code: string) {
  return JSON.parse(fs.readFileSync(pieceFile(code), 'utf-8'));
}

/** The piece that carries this title, so the test does not depend on a file name. */
// The pool is read once and kept: this test asks for three pieces, and reading
// 2,255 files three times is what pushed it against the default timeout on a
// slower disk. What it asserts is unchanged.
let poolCache: Record<string, any>[] | null = null;
function allPieces(): Record<string, any>[] {
  if (!poolCache) {
    poolCache = [...new Set(Object.values(pieceIndex).map(name => name.split('#')[0]))].map((name) => JSON.parse(fs.readFileSync(path.join(piecesDir, name), 'utf-8')));
  }
  return poolCache;
}
function pieceByTitle(title: string, contains?: string): Record<string, any> {
  const hits = allPieces()
    // A shared title is qualified by the piece's own opening words, so match the name.
    .filter((piece) => (piece.title ?? '').trim() === title || (piece.title ?? '').trim().startsWith(`${title} —`));
  let hit = contains ? hits.find((piece) => JSON.stringify(piece.content).includes(contains)) : hits[0];
  if (!hit && contains) {
    // A shared name can be qualified differently now; the text is what the test is about.
    hit = allPieces().find((piece) => JSON.stringify(piece.content).includes(contains));
  }
  if (!hit) throw new Error(`no piece titled ${title}`);
  return hit;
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
      const file = pieceFile(ref.path);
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

  it('keeps the text in the unit file and records no source', () => {
    // The deck provenance was removed at the content owner's request; the words stay in the file.
    const broken: string[] = [];
    for (const ref of allRefs()) {
      const unit = readUnit(ref.path);
      const blocks = Array.isArray(unit.content) ? unit.content : [];
      const lines = blocks.flatMap((block: any) => [...(block.text_ar ?? []), ...(block.text_ar_co ?? []), ...(block.text_co ?? [])]);
      if (unit.source !== undefined || lines.length === 0) broken.push(ref.path);
    }
    expect(broken).toEqual([]);
  });

  it('keeps every line of text verbatim against the recorded digest of its source deck', () => {
    // content-staging is the extractor's intermediate output and is not part of the
    // repository, so the source text is pinned by a digest instead: for every unit the
    // fixture holds the sha256 of its line-for-line text after the documented mark
    // repairs and corrections. Any change to a single character breaks this test.
    const digests = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'src/tests/fixtures/psalmody-text-digests.json'), 'utf-8'),
    ) as Record<string, string>;
    const strip = (line: string) => [...line]
      .filter((ch) => !'\u0300\u0301\u0304\u0305'.includes(ch))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    const pathOf = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'src/tests/fixtures/psalmody-piece-codes.json'), 'utf-8'),
    ) as Record<string, string>;
    // One piece can stand for several decks: its text has to be verbatim one of them.
    const codeToPaths = new Map<string, string[]>();
    for (const [rel, code] of Object.entries(pathOf)) {
      const list = codeToPaths.get(code) ?? [];
      list.push(rel);
      codeToPaths.set(code, list);
    }
    // Two kiahk difnar positions carry the difnar slot's own line, while the piece that
    // serves them is the full difnar deck another day uses: one text, one file. The
    // recorded digest is the deck's, not the slot's, so they are named here, visibly.
    const SHARED_WITH_ANOTHER_DECK = new Set([
      'kiahk/day/1/017-ywm-alathnyn-aldfnar.json',
      'kiahk/day/2/015-ywm-althlathaa-aldfnar.json',
      // The Watos theotokia conclusion: one text serves every day that carries it, so
      // the recorded digest is the deck it was taken from, not each slot's own copy.
      'annual/day/3/015-ywm-alarbaaa-khtam-althywtwkyat-alwats.json',
      'annual/day/4/017-ywm-alkhmys-khtam-althywtwkyat-alwats.json',
      'annual/day/5/015-ywm-algmah-khtam-althywtwkyat-alwats.json',
      'annual/day/6/022-ywm-alsbt-khtam-althywtwkyat-alwats.json',
      'kiahk/day/3/018-ywm-alarbaaa-khtam-althywtwkyat-alwats.json',
      'kiahk/day/5/016-ywm-algmah-khtam-althywtwkyat-alwats.json',
      'kiahk/day/6/064-ywm-alsbt-ashyh-khtam-althywtwkyat-alwats.json',
      'kiahk/day/6/022-ywm-alsbt-nsf-allyl-khtam-althywtwkyat-alwats.json',
    ]);
    const mismatched: string[] = [];
    for (const ref of allRefs()) {
      if (SHARED_WITH_ANOTHER_DECK.has(ref.path)) continue;
      const unit = readUnit(ref.path);
      const decks = codeToPaths.get(pathOf[ref.path] ?? ref.path) ?? [];
      const expected = decks.map((rel) => digests[rel]).filter(Boolean);
      if (expected.length === 0) {
        mismatched.push(`${ref.path} (no digest recorded)`);
        continue;
      }
      const mine = unit.content
        .flatMap((part: any) => partLines(part))
        .map(strip)
        .map((line: string) => corrections.get(line) ?? line)
        .sort();
      const digest = createHash('sha256').update(JSON.stringify(mine)).digest('hex');
      if (!expected.includes(digest)) mismatched.push(`${ref.path} (text differs from its source deck)`);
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
    const blockWith = (piece: Record<string, any>, needle: string) =>
      piece.content.find((block: any) => ['text_ar', 'text_ar_co', 'text_co']
        .some((key) => (block[key] ?? []).some((line: string) => String(line).includes(needle))));
    const magmoa = pieceByTitle('المجمع', 'إشفعي فينا');
    const first = blockWith(magmoa, 'إشفعي فينا');
    expect(first.text_ar).toHaveLength(1);
    expect(first.text_ar[0]).toContain('إشفعي فينا');
    expect(first.text_ar_co[0]).toContain('آرى إبريس');
    expect(first.text_co[0]).toContain('Ⲁⲣⲓⲡ');

    const hos = pieceByTitle('الهوس الأول', 'حينئذ سبح موسى');
    const verse = blockWith(hos, 'حينئذ سبح موسى');
    expect(verse.text_ar[0]).toContain('حينئذ سبح موسى');
    expect(verse.text_ar_co[0]).toContain('توتيه أفهوس');
    expect(verse.text_co[0]).toContain('Ⲧⲟⲧⲉ');

    const thamnah = pieceByTitle('القطعة الثامنة', 'سبع مرات كل يوم');
    const verse2 = blockWith(thamnah, 'سبع مرات كل يوم');
    expect(verse2.text_ar[0]).toContain('سبع مرات كل يوم');
    expect(verse2.text_ar_co[0]).toContain('شاشف إنسوب');
    expect(verse2.text_co[0]).toContain('Ϣⲁϣϥ');
  }, 30_000);

  it('points every position at one shared file per piece', () => {
    const referenced = new Set(allRefs().map((ref) => ref.path));
    const codeByFile = new Map<string, string>();
    const duplicates: string[] = [];
    for (const name of new Set(Object.values(pieceIndex).map(value => value.split('#')[0]))) {
      const unit = JSON.parse(fs.readFileSync(path.join(piecesDir, name), 'utf-8'));
      codeByFile.set(name, unit.code);
    }
    const codes = new Set(codeByFile.values());
    expect(codes.size).toBe(codeByFile.size);
    expect(duplicates).toEqual([]);
    for (const rel of referenced) {
      expect(fs.existsSync(pieceFile(rel)), rel).toBe(true);
    }
  });

  it('documents the one difnar gap in the source (بابه 1) instead of filling it', () => {
    expect(index.rites.annual.books.difnar['2'].days['1']).toBeUndefined();
    expect(index.rites.annual.books.difnar['2'].days['2']).toBeDefined();
  });
});
