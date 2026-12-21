#!/usr/bin/env node
/**
 * Refuse a package whose project root holds anything that is not a project file.
 *
 * package-verify compares a package with the working tree, so a stray file in
 * the tree passes that check. This guard compares the tree with a fixed list
 * instead: the root holds these entries and nothing else.
 *
 * This is a packaging check, not a build step. It runs from `npm run
 * guard:root` and from `package:verify`, never from `prebuild`: a normal build
 * happens in folders a tool owns (.git, .vercel, release, editor state), and
 * the guard must not decide whether those folders may build. Unknown names at
 * the root are still fatal, which is the whole point of the allowlist.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT_ALLOWED = new Set([
  '.editorconfig', '.github', '.gitignore', '.oxlintrc.json', '.prettierignore', '.prettierrc',
  'APPLY.md', 'MANIFEST.json', 'NOTES-AR.md', 'README.md',
  'build', 'coverage.md', 'docs', 'electron',
  'electron-builder.json5', 'electron-builder.yml', 'eslint.config.js', 'index.html',
  'package-lock.json', 'package.json', 'patches', 'public', 'resources', 'src', 'tools',
  'tsconfig.app.json', 'tsconfig.json', 'tsconfig.node.json', 'version.json', 'vite.config.ts',
]);
// Tooling state: a checkout, a deploy and an editor leave these behind, and none
// of them is a project file. They are ignored by name, not by pattern, so a
// stray that nobody recognises is still caught.
const IGNORED = new Set([
  'node_modules', 'dist', 'dist-electron', 'release',
  '.git', '.vercel', '.netlify', '.turbo', '.next', '.cache', 'coverage',
  '.idea', '.vscode', '.DS_Store',
]);

const strays = fs
  .readdirSync('.', { withFileTypes: true })
  .map((entry) => entry.name)
  .filter((name) => !IGNORED.has(name) && !name.endsWith('.tsbuildinfo'))
  .filter((name) => !ROOT_ALLOWED.has(name));

// The pieces pool holds one JSON file per piece, in category folders: files are
// .json, folders are folders, and nothing else may sit in there.
const piecesDir = path.join('resources', 'content', 'pieces');
const nonJson = [];
if (fs.existsSync(piecesDir)) {
  const walkPool = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkPool(full);
      else if (!entry.name.endsWith('.json')) nonJson.push(path.relative(piecesDir, full));
    }
  };
  walkPool(piecesDir);
}
if (nonJson.length > 0) {
  console.error(`Refusing to build: ${nonJson.length} non-JSON entr${nonJson.length === 1 ? 'y' : 'ies'} in resources/content/pieces:`);
  for (const name of nonJson.slice(0, 20)) console.error(`  ${name}`);
  process.exitCode = 1;
}

// Editor backups and Python byte-code caches are not project files, anywhere.
function findJunk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__pycache__') out.push(full);
      else findJunk(full, out);
    } else if (entry.name.endsWith('.orig') || entry.name.endsWith('.pyc')) {
      out.push(full);
    }
  }
  return out;
}
// Backup files and byte-code caches never ship (the package builder skips them),
// and a repository can already carry a few. They are reported, not fatal: a
// guard that fails on a file the build does not ship blocks the owner for
// nothing. Junk at the root is still fatal, through the allowlist above.
const junk = findJunk('.');
if (junk.length > 0) {
  console.warn(`warning: ${junk.length} backup or cache entr${junk.length === 1 ? 'y' : 'ies'} in the tree, excluded from the package:`);
  for (const name of junk.slice(0, 20)) console.warn(`  ${name}`);
}

if (strays.length > 0) {
  console.error(`Refusing to build: ${strays.length} entr${strays.length === 1 ? 'y' : 'ies'} outside the project root allowlist:`);
  for (const name of strays.slice(0, 40)) console.error(`  ${name}`);
  process.exitCode = 1;
} else {
  console.log('project root: only project files');
}
