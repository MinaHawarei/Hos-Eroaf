#!/usr/bin/env node
/**
 * Where does a piece's text already live?
 *
 * For "is this text already in the app", the corpus is the family that owns it,
 * not the pieces pool. This walks every family directory under
 * resources/content (agpeya, psalmody, incense, liturgy, lectionary, hymns,
 * synaxarium, pieces), normalises every line the same way, and reports which
 * family and file holds each line of the given pieces.
 *
 *   node tools/content/family-refs.mjs <piece-name> [<piece-name> ...]
 *
 * A line with no holder in any family is printed as MISSING: stop before
 * deleting and report it.
 */
import fs from 'node:fs';
import path from 'node:path';

const contentDir = path.join(process.cwd(), 'resources', 'content');
const HARAKAT = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;

function normalise(text) {
  return text
    .replace(HARAKAT, '')
    .replace(/[^\w\u0621-\u064a ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا');
}

function linesOf(node, out = []) {
  if (typeof node === 'string') {
    const t = node.trim();
    if (t) out.push(t);
  } else if (Array.isArray(node)) {
    for (const item of node) linesOf(item, out);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === 'content' || key === 'text_ar' || key === 'text_ar_co' || key === 'text_co') linesOf(value, out);
      else if (Array.isArray(value)) linesOf(value, out);
    }
  }
  return out;
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.json') && entry.name !== 'index.json') out.push(full);
  }
  return out;
}

const families = fs
  .readdirSync(contentDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const holders = new Map(); // normalised line -> [{family, file}]
for (const family of families) {
  for (const file of walk(path.join(contentDir, family))) {
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch {
      continue;
    }
    for (const line of linesOf(data)) {
      const key = normalise(line);
      if (!key) continue;
      if (!holders.has(key)) holders.set(key, []);
      holders.get(key).push({ family, file: path.relative(contentDir, file) });
    }
  }
}

const names = process.argv.slice(2);
if (names.length === 0) {
  console.error('usage: node tools/content/family-refs.mjs <piece-name>...');
  process.exitCode = 2;
} else {
  for (const name of names) {
    const file = path.join(contentDir, 'pieces', name.endsWith('.json') ? name : `${name}.json`);
    if (!fs.existsSync(file)) {
      console.log(`${name}: FILE MISSING`);
      continue;
    }
    const lines = linesOf(JSON.parse(fs.readFileSync(file, 'utf-8')));
    let missing = 0;
    const familiesHit = new Set();
    const examples = new Map();
    for (const line of lines) {
      const hit = holders.get(normalise(line));
      if (!hit) {
        missing += 1;
        console.log(`  MISSING: ${line.slice(0, 70)}`);
        continue;
      }
      for (const h of hit) {
        familiesHit.add(h.family);
        if (!examples.has(h.family)) examples.set(h.family, h.file);
      }
    }
    console.log(
      `${name}: ${lines.length} lines, ${missing} missing, families ${[...familiesHit].sort().join(', ') || 'none'}`,
    );
    for (const [family, file] of [...examples].sort()) console.log(`  ${family} <- ${file}`);
  }
}
