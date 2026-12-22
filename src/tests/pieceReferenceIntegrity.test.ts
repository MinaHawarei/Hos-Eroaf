import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');
const index = JSON.parse(
  fs.readFileSync(path.join(piecesDir, 'index.json'), 'utf-8'),
) as Record<string, string>;

/**
 * Mina's removal rule: a piece may only leave the pool once every key that
 * points at it is resolved. The guard here is the index itself — no key may
 * point at a piece file that is not there, so a removal that orphans a key
 * fails this test instead of shipping.
 *
 * The per-piece receipt (key count, or the list of keys to show him) comes from
 * `node tools/content/refs.mjs <piece-name>`.
 */
describe('piece reference integrity', () => {
  it('has no index key pointing at a missing piece file', () => {
    const dangling = Object.entries(index).filter(
      ([, value]) => !fs.existsSync(path.join(piecesDir, value.split('#')[0])),
    );
    expect(dangling).toEqual([]);
  });

  it('indexes the pool it sits in', () => {
    expect(Object.keys(index).length).toBeGreaterThan(2000);
    expect(fs.existsSync(path.join(piecesDir, 'index.json'))).toBe(true);
  });
});
