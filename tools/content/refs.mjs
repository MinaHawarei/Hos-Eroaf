#!/usr/bin/env node
/**
 * Receipt for content-piece references (Mina's removal rule).
 *
 * A piece may only leave the pool with a receipt: either "0 keys", or the list
 * of keys that point at it so he can decide. This script produces that receipt
 * from `resources/content/pieces/index.json`, the map that names every piece.
 *
 *   node tools/content/refs.mjs <piece-name> [<piece-name> ...]
 *       one receipt per piece: key count and the keys that point at it
 *
 *   node tools/content/refs.mjs --dangling
 *       index values whose piece file is missing (should be 0)
 *
 *   node tools/content/refs.mjs --orphans
 *       piece files on disk that no index value names (0 keys)
 */
import fs from 'node:fs';
import path from 'node:path';

const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');
const indexFile = path.join(piecesDir, 'index.json');
const index = JSON.parse(fs.readFileSync(indexFile, 'utf-8'));
// The pool is grouped in category folders; a piece is identified by its file name.
const pieceFiles = [];
const walkPool = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkPool(full);
    else if (entry.name.endsWith('.json') && entry.name !== 'index.json') pieceFiles.push(entry.name);
  }
};
walkPool(piecesDir);

const args = process.argv.slice(2);

if (args[0] === '--dangling') {
  // A value may name one entry of a piece: "<file>#<entry>".
  const missing = Object.entries(index).filter(
    ([, value]) => !fs.existsSync(path.join(piecesDir, value.split('#')[0])),
  );
  console.log(`${missing.length} dangling index values`);
  for (const [key, value] of missing) console.log(`  ${key} -> ${value}`);
} else if (args[0] === '--orphans') {
  // The pool is grouped in folders, so a piece is compared by its file name.
  const named = new Set(Object.values(index).map((value) => value.split('#')[0].split('/').pop()));
  const orphans = pieceFiles.filter((name) => !named.has(name));
  console.log(`${orphans.length} pieces with 0 keys (of ${pieceFiles.length})`);
  for (const name of orphans) console.log(`  ${name}`);
} else if (args.length === 0) {
  console.error('usage: node tools/content/refs.mjs <piece-name>... | --dangling | --orphans');
  process.exitCode = 2;
} else {
  for (const name of args) {
    const file = name.endsWith('.json') ? name : `${name}.json`;
    const keys = Object.entries(index)
      .filter(([, value]) => value.split('#')[0] === file)
      .map(([key]) => key);
    const exists = fs.existsSync(path.join(piecesDir, file));
    console.log(`${file}${exists ? '' : ' [FILE MISSING]'}: ${keys.length} key${keys.length === 1 ? '' : 's'}`);
    for (const key of keys) console.log(`  ${key}`);
  }
}
