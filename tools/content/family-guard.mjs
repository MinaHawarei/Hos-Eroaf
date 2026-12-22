#!/usr/bin/env node
/**
 * Refuse to build when a content family is missing its files.
 *
 * A package that carries only part of resources/content removes the families it
 * does not include when it is applied. This guard runs before every build and
 * fails when a family directory under resources/content holds no files besides
 * its index.json.
 */
import fs from 'node:fs';
import path from 'node:path';

const contentDir = path.join(process.cwd(), 'resources', 'content');

function countFiles(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) count += countFiles(path.join(dir, entry.name));
    else if (entry.name.endsWith('.json') && entry.name !== 'index.json') count += 1;
  }
  return count;
}

const families = fs
  .readdirSync(contentDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

// A family that carries an index but no files is the dangerous case: the index
// names content that is not there, and a package built from this tree would
// remove it on the other side. A directory with neither index nor files is only
// reported.
const hollow = [];
const bare = [];
for (const family of families) {
  const dir = path.join(contentDir, family);
  const count = countFiles(dir);
  const hasIndex = familyIndexes(family).length > 0;
  console.log(`${String(count).padStart(5)}  ${family}${hasIndex ? '' : '  (no index)'}`);
  if (count === 0 && hasIndex && !servedFromPool(family)) hollow.push(family);
  else if (count === 0 && hasIndex) console.log(`      ${family}: served from the pieces pool`);
  else if (count === 0) bare.push(family);
}

// A family whose texts now live in the pieces pool keeps only its index: the
// index names the pieces, and the app resolves them through pieces/index.json.
// That is only safe when every reference in the index does resolve, so it is
// checked rather than assumed.
//
// An index can sit at the family root (agpeya, incense) or one level down
// (liturgy keeps its prologue index under liturgy/prologue/index.json).
function familyIndexes(family) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 2) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name), depth + 1);
      else if (entry.name === 'index.json') out.push(path.join(dir, entry.name));
    }
  };
  walk(path.join(contentDir, family), 0);
  return out;
}

function servedFromPool(family) {
  const indexes = familyIndexes(family);
  const poolIndexPath = path.join(contentDir, 'pieces', 'index.json');
  if (indexes.length === 0 || !fs.existsSync(poolIndexPath)) return false;
  const pool = JSON.parse(fs.readFileSync(poolIndexPath, 'utf-8'));
  const refs = [];
  const walk = (value) => {
    if (typeof value === 'string') refs.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  for (const indexPath of indexes) walk(JSON.parse(fs.readFileSync(indexPath, 'utf-8')));
  // A reference resolves to a piece file, and may name one entry of a piece:
  // "<file>#<entry>". The entry has to exist, so a reference that names a missing
  // entry fails here rather than at runtime.
  const entryCache = new Map();
  const hasEntry = (file, entry) => {
    if (!entry) return true;
    if (!entryCache.has(file)) {
      const full = path.join(contentDir, 'pieces', file);
      entryCache.set(file, fs.existsSync(full)
        ? Object.keys(JSON.parse(fs.readFileSync(full, 'utf-8')).entries ?? {})
        : []);
    }
    return entryCache.get(file).includes(entry);
  };
  const unresolved = refs.filter((ref) => {
    if (!ref.endsWith('.json') && !pool[ref]) return false;
    const stem = ref.replace(/\.json$/, '').split('/').pop();
    const value = pool[ref] ?? pool[ref.replace(/\.json$/, '')] ?? pool[stem];
    if (!value) return true;
    const [file, entry] = value.split('#');
    return !fs.existsSync(path.join(contentDir, 'pieces', file)) || !hasEntry(file, entry);
  });
  if (unresolved.length > 0) {
    console.error(`Refusing to build: ${family} keeps only its index but ${unresolved.length} of its references do not resolve to a piece, e.g. ${unresolved[0]}`);
    return false;
  }
  return true;
}

if (bare.length > 0) console.warn(`Empty family directories without an index: ${bare.join(', ')}`);

if (hollow.length > 0) {
  console.error(`Refusing to build: content families with an index but no files: ${hollow.join(', ')}`);
  process.exitCode = 1;
}
