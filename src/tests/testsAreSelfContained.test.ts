import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * A test may only read files the repository carries.
 *
 * `psalmodyContent.test.ts` used to load its line repairs from
 * `docs/content-notes/psalmody/CORRECTIONS.tsv`. A checkout without `docs/`
 * then ran the digest check with an empty corrections map and reported every
 * repaired unit as «text differs from its source deck» — a red CI that named
 * the content, not the missing input. The repairs now ship as a fixture.
 */
const testsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(testsDir, '..', '..');

describe('test suite inputs', () => {
  it('keeps every fixture a test reads inside the repository', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts')) {
          const text = fs
            .readFileSync(full, 'utf-8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/^\s*\/\/.*$/gm, '');
          // `docs/` is working documentation, not part of what a checkout of the
          // app carries: a test that reads it is red for whoever lacks it.
          if (/(['"`])docs\//.test(text)) offenders.push(path.relative(repoRoot, full));
        }
      }
    };
    walk(testsDir);
    expect(offenders).toEqual([]);
  });
});
