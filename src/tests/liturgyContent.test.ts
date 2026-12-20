import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { readUnit } from './helpers/units';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../resources/content/liturgy');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json');
const BLOCK_KEYS = ['speaker', 'text_ar', 'text_ar_co', 'text_co'];

describe('liturgy content schema', () => {
  it('covers a non-trivial number of files', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('keeps the text inside the unit file, with no shared pool beside it', () => {
    expect(fs.existsSync(path.join(dir, 'texts'))).toBe(false);
  });

  for (const f of files) {
    it(f, () => {
      const d = readUnit(path.join(dir, f));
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
