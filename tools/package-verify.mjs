#!/usr/bin/env node
/**
 * Refuse a replacement package that does not restore the tree.
 *
 * A package that carries only part of the project deletes what it leaves out
 * when it is laid over a cleared repo. This compares an archive's file list with
 * the working tree's, and fails on any file the archive does not restore.
 *
 *   node tools/package-verify.mjs <archive> [<archive> ...]
 *
 * Accepts .zip and .7z. Excludes the directories that are built, not kept:
 * node_modules, dist, dist-electron, .git, and *.tsbuildinfo.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EXCLUDED_DIRS = new Set(['node_modules', 'dist', 'dist-electron', '.git']);

function treeFiles(dir = '.', out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.posix.join(dir === '.' ? '' : dir.replace(/^\.\//, ''), entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      treeFiles(rel, out);
    } else if (entry.isFile() && !entry.name.endsWith('.tsbuildinfo')) {
      out.push(rel);
    }
  }
  return out;
}

function archiveFiles(archive) {
  const isSevenZip = archive.endsWith('.7z');
  const raw = isSevenZip
    ? execFileSync('7z', ['l', '-ba', '-slt', archive], { encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 })
    : execFileSync('unzip', ['-Z1', archive], { encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 });
  const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean);
  if (isSevenZip) {
    // Blocks describe one entry each; directory entries carry an Attributes line starting with D.
    const files = [];
    let current = null;
    for (const line of lines) {
      if (line.startsWith('Path = ')) {
        current = { path: line.slice(7), isDir: false };
        files.push(current);
      } else if (line.startsWith('Attributes = ') && current) {
        current.isDir = line.slice(13).trim().startsWith('D');
      }
    }
    return files.filter((entry) => !entry.isDir && entry.path !== archive).map((entry) => entry.path);
  }
  return lines.filter((line) => !line.endsWith('/'));
}

const archives = process.argv.slice(2);
if (archives.length === 0) {
  console.error('usage: node tools/package-verify.mjs <archive> [<archive> ...]');
  process.exitCode = 2;
} else {
  const tree = new Set(treeFiles());
  let failed = false;
  const union = new Set();
  for (const archive of archives) {
    if (!fs.existsSync(archive)) {
      console.error(`${archive}: missing`);
      failed = true;
      continue;
    }
    const entries = new Set(archiveFiles(archive));
    const missing = [...tree].filter((file) => !entries.has(file));
    const extra = [...entries].filter((file) => !tree.has(file));
    console.log(`${archive}: ${entries.size} entries, tree ${tree.size} files, missing ${missing.length}, extra ${extra.length}`);
    for (const file of missing.slice(0, 40)) console.log(`  missing: ${file}`);
    for (const file of extra.slice(0, 40)) console.log(`  extra: ${file}`);
    for (const entry of entries) union.add(entry);
    if (missing.length > 0) failed = true;
  }

  if (archives.length > 1) {
    const unionMissing = [...tree].filter((file) => !union.has(file));
    console.log(`union of ${archives.length} archives: ${union.size} entries, missing ${unionMissing.length}`);
    for (const file of unionMissing.slice(0, 40)) console.log(`  union missing: ${file}`);
    if (unionMissing.length > 0) failed = true;
  }
  if (failed) process.exitCode = 1;
}
