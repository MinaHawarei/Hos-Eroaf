import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { SEASON_KEYS, loadSeasonOrder } from '../core/liturgy/seasonOrders';

/**
 * A second guard beside «marks a unit ready exactly when its text ships».
 *
 * That test checks the authored ready flag against the pool. This one checks
 * reality on its own terms: the text a reading unit promises must exist
 * somewhere the app can serve it from — the pieces pool, or the content family
 * that owns it (liturgy for the liturgy readings, psalmody, agpeya, incense).
 *
 * It can go red without any flag being wrong: a piece whose text is not in the
 * pool and not in its family fails here even when `ready` is honest about it.
 */

const contentDir = path.join(process.cwd(), 'resources', 'content');
const piecesDir = path.join(contentDir, 'pieces');
const HARAKAT = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;

function normalise(text: string): string {
  return text
    .replace(HARAKAT, '')
    .replace(/[^\w\u0621-\u064a ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا');
}

function textLines(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed) out.push(trimmed);
  } else if (Array.isArray(value)) {
    for (const item of value) textLines(item, out);
  } else if (value && typeof value === 'object') {
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (key === 'content' || key === 'text_ar' || key === 'text_ar_co' || key === 'text_co') textLines(inner, out);
      else if (Array.isArray(inner)) textLines(inner, out);
    }
  }
  return out;
}

function walkJson(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJson(full, out);
    else if (entry.name.endsWith('.json') && entry.name !== 'index.json') out.push(full);
  }
  return out;
}

/** Every line the content families can serve, keyed by the family that holds it. */
function familyCorpus(): Set<string> {
  const corpus = new Set<string>();
  for (const family of ['liturgy', 'psalmody', 'agpeya', 'incense']) {
    const dir = path.join(contentDir, family);
    if (!fs.existsSync(dir)) continue;
    for (const file of walkJson(dir)) {
      let data: unknown;
      try {
        data = JSON.parse(fs.readFileSync(file, 'utf-8'));
      } catch {
        continue;
      }
      for (const line of textLines(data)) {
        const key = normalise(line);
        if (key) corpus.add(key);
      }
    }
  }
  return corpus;
}

describe('reading units have text somewhere the app can serve', () => {
  it('resolves every ready reading unit to its piece, and the piece text to a family', async () => {
    const index = JSON.parse(fs.readFileSync(path.join(piecesDir, 'index.json'), 'utf-8')) as Record<string, string>;
    const corpus = familyCorpus();
    const problems: string[] = [];

    for (const key of SEASON_KEYS) {
      const season = await loadSeasonOrder(key);
      if (!season) continue;
      for (const order of season.orders) {
        for (const unit of order.units) {
          if (unit.type !== 'reading' || !unit.ready) continue;
          const file = index[unit.id];
          const piece = file ? path.join(piecesDir, file) : '';
          if (!piece || !fs.existsSync(piece)) {
            problems.push(`${key} ${unit.id}: ready but no piece`);
            continue;
          }
          const lines = textLines(JSON.parse(fs.readFileSync(piece, 'utf-8')));
          const missing = lines.filter((line) => {
            const norm = normalise(line);
            return norm.length > 0 && !corpus.has(norm);
          });
          if (missing.length === lines.length && lines.length > 0) {
            problems.push(`${key} ${unit.id}: none of its ${lines.length} lines is in a family`);
          }
        }
      }
    }

    expect(problems).toEqual([]);
  }, 180_000);
});
