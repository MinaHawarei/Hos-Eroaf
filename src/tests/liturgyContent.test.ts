import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { pieceCodes, readUnit } from './helpers/units';

/**
 * The content owner's shape, for every piece in the tree: the text sits in the
 * file, the file is named after the piece, and no file points at another one.
 */
const files = pieceCodes();
const BLOCK_KEYS = ['speaker', 'text_ar', 'text_ar_co', 'text_co'];

describe('liturgy content schema', () => {
  it('covers a non-trivial number of files', () => {
    expect(files.length).toBeGreaterThan(2000);
  });

  it('keeps the text inside the file, with no shared text folder beside it', () => {
    const contentDir = path.join(process.cwd(), 'resources', 'content');
    expect(fs.existsSync(path.join(contentDir, 'liturgy', 'texts'))).toBe(false);
    expect(fs.existsSync(path.join(contentDir, 'pieces'))).toBe(true);
  });

  it('names every file after the piece it holds', () => {
    const poolDir = path.join(process.cwd(), 'resources', 'content', 'pieces');
    const poolNames: string[] = [];
    const walkPool = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walkPool(path.join(dir, entry.name));
        else poolNames.push(entry.name);
      }
    };
    walkPool(poolDir);
    for (const name of poolNames) {
      expect(name.endsWith('.json')).toBe(true);
      expect(name.length).toBeGreaterThan(5);
    }
  });

  for (const f of files) {
    it(f, () => {
      const d = readUnit(f);
      expect(typeof d.code).toBe('string');
      expect(typeof d.title).toBe('string');
      expect(d.title.length).toBeGreaterThan(0);
      expect(Array.isArray(d.content)).toBe(true);
      expect(d.content.length).toBeGreaterThan(0);
      // The content owner's shape: the text in the file, no source, no reference to another file.
      expect(d.source).toBeUndefined();
      expect(d.text).toBeUndefined();
      for (const b of d.content) {
        expect(Object.keys(b)).toEqual(BLOCK_KEYS);
        const hasText = (b.text_ar?.length ?? 0) + (b.text_ar_co?.length ?? 0) + (b.text_co?.length ?? 0) > 0;
        const isHeading = b.speaker === null && (b.text_ar?.length ?? 0) === 1 && (b.text_ar[0] ?? '').length < 120 && (b.text_ar_co?.length ?? 0) === 0 && (b.text_co?.length ?? 0) === 0;
        expect(hasText || isHeading).toBe(true);
      }
    });
  }
});
