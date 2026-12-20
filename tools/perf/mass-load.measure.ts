import { describe, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * How long a mass takes to open, measured rather than guessed.
 *
 * The content source is exercised against the shipped files with one fixed cost
 * per request, the way a phone on a slow network pays for each round trip. What
 * the number shows is the shape of the load: how many requests are made, and how
 * many of them wait for the one before.
 *
 *   npx vitest run --config tools/perf/vitest.config.ts
 */
const RTT_MS = 20;
const ROOT = path.join(process.cwd(), 'resources', 'content');

const CASES = [
  { name: 'annual day', data: { dayKey: 'day-2-2', dayName: 'الإثنين', season: 'annual' } },
  { name: 'great lent weekday', data: { dayKey: 'gl-3-1', dayName: 'الإثنين', season: 'great_lent' } },
  { name: 'pentecost', data: { dayKey: 'pent-1-0', dayName: 'الأحد', season: 'pentecost' } },
  { name: 'holy thursday', data: { dayKey: 'hw-thursday', dayName: 'الخميس', season: 'holy_week' } },
  { name: 'nativity fast', data: { dayKey: 'day-4-10', dayName: 'الأحد', season: 'nativity_fast' } },
];

describe('mass load', () => {
  it('records requests and elapsed time per case', async () => {
    const results: Array<Record<string, unknown>> = [];
    for (const testCase of CASES) {
      let requests = 0;
      let inFlight = 0;
      let peak = 0;
      globalThis.fetch = (async (input: any) => {
        const url = String(input);
        const rel = url.split('/content/')[1] ?? '';
        requests += 1;
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setTimeout(resolve, RTT_MS));
        inFlight -= 1;
        const file = path.join(ROOT, decodeURIComponent(rel));
        if (!fs.existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
        const body = fs.readFileSync(file, 'utf-8');
        return { ok: true, json: async () => JSON.parse(body) } as unknown as Response;
      }) as typeof fetch;

      const { getLiturgy } = await import('../../src/services/webContentSource');
      const started = Date.now();
      const sections = await getLiturgy(testCase.data as Record<string, unknown>);
      const elapsed = Date.now() - started;
      results.push({
        case: testCase.name,
        requests,
        peakInFlight: peak,
        ms: elapsed,
        rounds: Math.round(elapsed / RTT_MS),
        sections: sections ? Object.keys(sections).length : 0,
      });
    }
    const out = process.env.PERF_OUT || '/tmp/mass-load.json';
    fs.writeFileSync(out, JSON.stringify(results, null, 1));
    console.log(JSON.stringify(results, null, 1));
  });
});
