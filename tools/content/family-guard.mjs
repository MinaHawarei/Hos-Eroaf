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
  const hasIndex = fs.existsSync(path.join(dir, 'index.json'));
  console.log(`${String(count).padStart(5)}  ${family}${hasIndex ? '' : '  (no index)'}`);
  if (count === 0 && hasIndex) hollow.push(family);
  else if (count === 0) bare.push(family);
}

if (bare.length > 0) console.warn(`Empty family directories without an index: ${bare.join(', ')}`);

if (hollow.length > 0) {
  console.error(`Refusing to build: content families with an index but no files: ${hollow.join(', ')}`);
  process.exitCode = 1;
}
