import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { pieceCodes, pieceEntryName, pieceIndex, readUnit } from './helpers/units';

/**
 * A piece may hold several named entries, and a reference may name one:
 * "<file>#<entry>". A reference without an entry reads the piece whole, and a
 * piece with no entries reads exactly as it always did.
 */
describe('multi-entry pieces', () => {
  const index = pieceIndex();
  const withEntry = Object.keys(index).filter(code => index[code].includes('#'));

  it('names an entry in the index where one is wanted', () => {
    expect(withEntry.length).toBeGreaterThan(500);
    for (const code of withEntry) {
      expect(pieceEntryName(code)).toBeTruthy();
      expect(fs.existsSync(path.join(process.cwd(), 'resources', 'content', 'pieces', index[code].split('#')[0]))).toBe(true);
    }
  });

  it('reads one entry when the reference names it, and the whole piece when it does not', () => {
    const one = readUnit('rba_llsyda_alazra_2');
    const all = readUnit('arbaa_alnaqws');
    expect(one.title).toBe('رُبع للسيدة العذراء');
    expect(one.content.length).toBe(1);
    expect(all.content.length).toBe(10);
    expect(all.entries && Object.keys(all.entries).length).toBe(10);
    // The whole file is the ten entries in order, nothing added.
    expect(all.content.map((block: any) => block.text_ar?.[0])).toEqual(
      Object.values(all.entries).map((entry: any) => entry.content[0].text_ar[0])
    );
  });

  it('leaves every single-entry piece exactly as it was', () => {
    const plain = pieceCodes().filter(code => !index[code].includes('#')).slice(0, 50);
    for (const code of plain) {
      const unit = readUnit(code);
      const file = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'resources', 'content', 'pieces', index[code].split('#')[0]), 'utf-8'));
      expect(unit).toEqual(file);
    }
  });
});
