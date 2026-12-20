import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { readUnit } from './helpers/units';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../resources/content/liturgy');
// The shared text pool is not a unit; every unit names its text with `text`.
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));

describe('liturgy content schema', () => {
  it('covers a non-trivial number of files', () => {
    expect(files.length).toBeGreaterThan(50);
  });
  for (const f of files) {
    it(f, () => {
      const d = readUnit(path.join(dir, f));
      expect(typeof d.code).toBe('string');
      expect(typeof d.title).toBe('string');
      expect(d.title.length).toBeGreaterThan(0);
      expect(Array.isArray(d.content)).toBe(true);
      expect(d.content.length).toBeGreaterThan(0);
      for (const b of d.content) {
        const hasText = (b.text_ar?.length ?? 0) + (b.text_ar_co?.length ?? 0) + (b.text_co?.length ?? 0) > 0;
        const isHeading = b.speaker === null && (b.text_ar?.length ?? 0) === 1 && (b.text_ar[0] ?? '').length < 120 && (b.text_ar_co?.length ?? 0) === 0 && (b.text_co?.length ?? 0) === 0;
        expect(hasText || isHeading).toBe(true);
      }
      expect(d.source).toBeDefined();
      const fromWeb = typeof d.source.site === 'string' && typeof d.source.url === 'string';
      const fromStaging = typeof d.source.repo === 'string' && typeof d.source.path === 'string';
      // Files whose origin is not recorded anywhere in the repo are listed in
      // resources/content/liturgy/UNVERIFIED_SOURCES.md; each one still has to say what is missing.
      const documentedUnverified = d.source.status === 'unverified'
        && typeof d.source.note === 'string' && d.source.note.length > 0;
      expect(fromWeb || fromStaging || documentedUnverified).toBe(true);
    });
  }
});
