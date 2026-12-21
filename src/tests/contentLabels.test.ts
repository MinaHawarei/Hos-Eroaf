import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pieceCodes, readUnit } from './helpers/units';

/**
 * A heading is a heading, not prayer text.
 *
 * The decks print «الإنجيل» or «المزامير» on its own line above the reading it
 * introduces. In the app the reading follows in its own slide, so a line that is
 * only that heading leaves the reader with a bare label mid-slide.
 */
const HEADINGS = new Set([
  'الإنجيل',
  'الانجيل',
  'المزامير',
  'المزمور',
  'السنكسار',
  'البولس',
  'الابركسيس',
  'الإبركسيس',
  'مرد الإنجيل',
  'مرد الانجيل',
]);

// Three pieces are nothing but the heading the deck printed before the reading
// («1 — الإنجيل», «المزمور الثاني عشر», «دامريس وآخرون معهما»). The heading is the
// whole piece, so removing it would leave an empty file; they are named here, visibly.
const HEADING_ONLY = new Set(['1 — الإنجيل', 'المزمور الثاني عشر', 'دامريس وآخرون معهما']);

describe('content labels', () => {
  it('leaves no bare heading line inside a piece', () => {
    const found: string[] = [];
    for (const code of pieceCodes()) {
      const unit = readUnit(code) as any;
      const title = String(unit.title ?? '').trim();
      if (HEADING_ONLY.has(title)) continue;
      for (const [partIndex, part] of (unit.content ?? []).entries()) {
        for (const key of ['text_ar', 'text_co'] as const) {
          for (const line of (part[key] ?? []) as string[]) {
            const text = String(line).trim().replace(/^[:：]+|[:：]+$/g, '').trim();
            if (HEADINGS.has(text)) found.push(`${code} p${partIndex} ${key}: ${text}`);
          }
        }
      }
    }
    expect(found).toEqual([]);
  });
});

describe('service heading lines', () => {
  const HOUR = /^(الإنجيل|الانجيل|إنجيل|انجيل|المزامير|المزمور|مزامير|مزمور)\s+(و\s+)?(العشية|عشية|باكر|نصف\s+الليل|الثالثة|السادسة|التاسعة)(\s+و\s+(العشية|عشية|باكر|نصف\s+الليل|الثالثة|السادسة|التاسعة))*$/;

  it('leaves no standalone service heading line', () => {
    const found: string[] = [];
    for (const code of pieceCodes()) {
      const unit = readUnit(code) as any;
      if (HEADING_ONLY.has(String(unit.title ?? '').trim())) continue;
      for (const [partIndex, part] of (unit.content ?? []).entries()) {
        for (const key of ['text_ar', 'text_co'] as const) {
          for (const line of (part[key] ?? []) as string[]) {
            const text = String(line).trim().replace(/^[:：]+|[:：]+$/g, '').trim();
            if (HOUR.test(text)) found.push(`${code} p${partIndex} ${key}: ${text}`);
          }
        }
      }
    }
    expect(found).toEqual([]);
  });
});
