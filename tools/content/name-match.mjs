#!/usr/bin/env node
/**
 * Score a piece's opening against a reference index of named prayers.
 *
 *   node tools/content/name-match.mjs --index <index.tsv> [--piece <name>] [--limit N] [--out <file.tsv>]
 *
 * The index is a TSV with a header row naming its columns. Required: a heading
 * column (`heading`, `name` or `title`) and a first-line column
 * (`first_line_ar`, `first_line` or `line`). A `page` and a `url` column are
 * carried through to the report when present.
 *
 * For each piece: the first Arabic lines of its content are normalised (no
 * diacritics, no tatweel, ى→ي, ة→ه, أإآ→ا, punctuation and spaces removed),
 * and scored against every row's first line with a character-bigram Dice
 * coefficient. The best row is reported with its score, the runner-up with its
 * score, and a verdict:
 *
 *   match       best score >= 0.90 and at least 0.03 ahead of the runner-up
 *   ambiguous   two rows within 0.03 of each other at 0.75 or more
 *   no match    best score below 0.90
 *
 * Nothing is renamed here. This only produces the evidence.
 */
import fs from 'node:fs';
import path from 'node:path';

const HARAKAT = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;

function normalise(text) {
  return text
    .replace(HARAKAT, '')
    .replace(/[^\w\u0621-\u064a]+/g, '')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا');
}

function bigrams(text) {
  const grams = new Map();
  for (let i = 0; i < text.length - 1; i += 1) {
    const gram = text.slice(i, i + 2);
    grams.set(gram, (grams.get(gram) ?? 0) + 1);
  }
  return grams;
}

function dice(a, b) {
  if (!a.length || !b.length) return 0;
  const ga = bigrams(a);
  const gb = bigrams(b);
  let shared = 0;
  let total = 0;
  for (const [gram, count] of ga) {
    total += count;
    shared += Math.min(count, gb.get(gram) ?? 0);
  }
  for (const count of gb.values()) total += count;
  return (2 * shared) / total;
}

function readIndex(file) {
  const lines = fs.readFileSync(file, 'utf-8').split('\n').filter((line) => line.trim());
  const header = lines[0].split('\t').map((cell) => cell.trim().toLowerCase());
  const pick = (...names) => header.findIndex((cell) => names.includes(cell));
  const heading = pick('heading', 'name', 'title');
  const firstLine = pick('first_line_ar', 'first_line', 'line');
  const page = pick('page');
  const url = pick('url');
  const flag = pick('flag');
  if (heading < 0 || firstLine < 0) {
    throw new Error('index needs a heading column and a first_line_ar column');
  }
  return lines.slice(1).map((line) => {
    const cells = line.split('\t');
    return {
      heading: cells[heading] ?? '',
      firstLine: cells[firstLine] ?? '',
      page: page >= 0 ? cells[page] ?? '' : '',
      url: url >= 0 ? cells[url] ?? '' : '',
      flag: flag >= 0 ? (cells[flag] ?? '').trim().toLowerCase() : '',
    };
  }).filter((row) => row.heading && row.firstLine && !row.flag.includes('rubric'));
}

function pieceLines(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const arabic = [];
  for (const part of data.content ?? []) {
    if (!part || typeof part !== 'object') continue;
    for (const key of ['text_ar', 'text_ar_co', 'text_co']) {
      for (const line of part[key] ?? []) {
        if (typeof line === 'string' && line.trim()) arabic.push(line.trim());
      }
    }
  }
  return { title: data.title ?? '', lines: arabic };
}

const args = process.argv.slice(2);
const value = (flag) => {
  const at = args.indexOf(flag);
  return at >= 0 ? args[at + 1] : undefined;
};

const indexFile = value('--index');
const onlyPiece = value('--piece');
const outFile = value('--out');
if (!indexFile) {
  console.error('usage: node tools/content/name-match.mjs --index <index.tsv> [--piece <name>] [--out <file.tsv>]');
  process.exitCode = 2;
} else {
  const rows = readIndex(indexFile).map((row) => ({ ...row, norm: normalise(row.firstLine) }));
  const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');
  const names = onlyPiece
    ? [onlyPiece.endsWith('.json') ? onlyPiece : `${onlyPiece}.json`]
    : fs.readdirSync(piecesDir).filter((name) => name.endsWith('.json') && name !== 'index.json').sort();

  const results = [];
  for (const name of names) {
    const file = path.join(piecesDir, name);
    if (!fs.existsSync(file)) {
      results.push([name, 'MISSING', '', '0', '', '0', 'no match']);
      continue;
    }
    const { title, lines } = pieceLines(file);
    // Score the row against each of the piece's opening lines and keep the best:
    // a piece often opens with a Coptic incipit whose Arabic follows on the next line.
    const openings = lines.slice(0, 4).map(normalise).filter(Boolean);
    const scored = rows
      .map((row) => ({
        row,
        score: openings.reduce((best, line) => {
          const direct = dice(line, row.norm);
          // A row whose first line is contained in the piece's line is a strong signal
          // even when the piece carries a longer version of the same prayer.
          const contained = line.includes(row.norm) ? 0.95 + 0.05 * (row.norm.length / line.length) : 0;
          return Math.max(best, direct, contained);
        }, 0),
      }))
      .sort((a, b) => b.score - a.score);
    const best = scored[0];
    const second = scored[1];
    let verdict = 'no match';
    if (best && best.score >= 0.9) verdict = second && best.score - second.score < 0.03 ? 'ambiguous' : 'match';
    else if (best && second && best.score >= 0.75 && best.score - second.score < 0.03) verdict = 'ambiguous';
    results.push([
      name.replace(/\.json$/, ''),
      title,
      best ? best.row.heading : '',
      best ? best.score.toFixed(3) : '0',
      second ? second.row.heading : '',
      second ? second.score.toFixed(3) : '0',
      verdict,
    ]);
  }

  const header = ['piece', 'piece_title', 'best_heading', 'best_score', 'second_heading', 'second_score', 'verdict'];
  const body = [header.join('\t'), ...results.map((row) => row.join('\t'))].join('\n');
  if (outFile) fs.writeFileSync(outFile, `${body}\n`, 'utf-8');
  const counts = results.reduce((acc, row) => {
    acc[row[6]] = (acc[row[6]] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`pieces ${results.length}`);
  for (const [verdict, count] of Object.entries(counts)) console.log(`  ${verdict}: ${count}`);
  if (!outFile) console.log(body.split('\n').slice(0, 6).join('\n'));
}
