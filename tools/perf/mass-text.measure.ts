import { describe, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * The resolved text of every season's mass, written out so two trees can be
 * compared line by line. Run it in the tree before a content change and in the
 * tree after, then diff the two files: any difference is a difference the app
 * would show.
 *
 *   PERF_OUT=/tmp/mass-text.json npx vitest run --config tools/perf/vitest.config.ts mass-text
 */
const ROOT = path.join(process.cwd(), 'resources', 'content');

const CASES = [
  { name: 'annual', data: { dayKey: 'day-2-2', dayName: 'الإثنين', season: 'annual' } },
  { name: 'annual-sunday', data: { dayKey: 'day-2-5', dayName: 'الأحد', season: 'annual' } },
  { name: 'great_lent', data: { dayKey: 'gl-3-1', dayName: 'الإثنين', season: 'great_lent' } },
  { name: 'great_lent_sunday', data: { dayKey: 'gl-3-0', dayName: 'الأحد', season: 'great_lent' } },
  { name: 'pentecost', data: { dayKey: 'pent-1-0', dayName: 'الأحد', season: 'pentecost' } },
  { name: 'holy_week_thursday', data: { dayKey: 'hw-thursday', dayName: 'الخميس', season: 'holy_week' } },
  { name: 'holy_week_friday', data: { dayKey: 'hw-good_friday', dayName: 'الجمعة', season: 'holy_week' } },
  { name: 'jonah', data: { dayKey: 'jonah-2', dayName: 'الأربعاء', season: 'jonah_fast' } },
  { name: 'nativity_fast', data: { dayKey: 'day-4-10', dayName: 'الأحد', season: 'nativity_fast' } },
  { name: 'apostles_fast', data: { dayKey: 'day-11-1', dayName: 'الثلاثاء', season: 'apostles_fast' } },
  { name: 'palm_sunday', data: { dayKey: 'gl-7-0', dayName: 'الأحد', season: 'great_lent' } },
  { name: 'no_bishop', data: { dayKey: 'day-2-2', dayName: 'الإثنين', season: 'annual', diocesan_bishop: { name: '', role: 'أسقف', coRole: 'أبيسكوبوس', DefNoun: 'ان ' }, visiting_bishops: [] } },
];

describe('mass text', () => {
  it('writes the resolved text of every case', async () => {
    const out: Record<string, unknown> = {};
    for (const testCase of CASES) {
      globalThis.fetch = (async (input: any) => {
        const rel = String(input).split('/content/')[1] ?? '';
        const file = path.join(ROOT, decodeURIComponent(rel));
        if (!fs.existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
        return { ok: true, json: async () => JSON.parse(fs.readFileSync(file, 'utf-8')) } as unknown as Response;
      }) as typeof fetch;

      const { getLiturgy } = await import('../../src/services/webContentSource');
      const sections = await getLiturgy(testCase.data as Record<string, unknown>);
      out[testCase.name] = sections;
    }
    fs.writeFileSync(process.env.PERF_OUT || '/tmp/mass-text.json', JSON.stringify(out, null, 1));
  });
});
