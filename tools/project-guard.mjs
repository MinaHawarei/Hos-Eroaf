#!/usr/bin/env node
/**
 * Refuse a build whose project root holds anything that is not a project file.
 *
 * package-verify compares a package with the working tree, so a stray file in
 * the tree passes that check. This guard compares the tree with a fixed list
 * instead: the root holds these entries and nothing else. Generated
 * directories (node_modules, dist, dist-electron) and *.tsbuildinfo are
 * ignored.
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
const IGNORED = new Set(['node_modules', 'dist', 'dist-electron']);

const strays = fs
  .readdirSync('.', { withFileTypes: true })
  .map((entry) => entry.name)
  .filter((name) => !IGNORED.has(name) && !name.endsWith('.tsbuildinfo'))
  .filter((name) => !ROOT_ALLOWED.has(name));

// The pieces pool is flat: one JSON file per piece, nothing else.
const piecesDir = path.join('resources', 'content', 'pieces');
const nonJson = fs.existsSync(piecesDir)
  ? fs.readdirSync(piecesDir, { withFileTypes: true }).filter((entry) => !entry.isFile() || !entry.name.endsWith('.json')).map((entry) => entry.name)
  : [];
if (nonJson.length > 0) {
  console.error(`Refusing to build: ${nonJson.length} non-JSON entr${nonJson.length === 1 ? 'y' : 'ies'} in resources/content/pieces:`);
  for (const name of nonJson.slice(0, 20)) console.error(`  ${name}`);
  process.exitCode = 1;
}

if (strays.length > 0) {
  console.error(`Refusing to build: ${strays.length} entr${strays.length === 1 ? 'y' : 'ies'} outside the project root allowlist:`);
  for (const name of strays.slice(0, 40)) console.error(`  ${name}`);
  process.exitCode = 1;
} else {
  console.log('project root: only project files');
}
