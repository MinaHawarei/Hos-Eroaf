import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { PsalmodyConfigService, PsalmodyIndex } from '../core/psalmody/PsalmodyConfigService';

const service = new PsalmodyConfigService();

const synthetic: PsalmodyIndex = {
  schemaVersion: '1.0.0',
  days: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  months: { '1': 'توت', '4': 'كيهك' },
  rites: {
    annual: {
      label_ar: 'التسبحة السنوية',
      books: {
        vespers: { label_ar: 'عشية', units: [{ path: 'v1' }, { path: 'v2' }] },
        midnight: { label_ar: 'نصف الليل', units: [{ path: 'm1' }] },
        morning: { label_ar: 'باكر', units: [{ path: 'b1' }] },
        occasions: { label_ar: 'الأعياد', units: [{ path: 'o1' }] },
        days: {
          '6': {
            label_ar: 'السبت',
            units: [{ path: 'd1' }, { path: 'd2' }, { path: 'difnar-slot', slot: 'difnar' }, { path: 'd3' }],
          },
        },
        difnar: {
          '1': { label_ar: 'الدفنار — توت', days: { '5': { path: 'df-tout-5' } } },
        },
      },
    },
    kiahk: {
      label_ar: 'تسبحة كيهك',
      books: {
        vespers: { label_ar: 'عشية كيهك', units: [{ path: 'kv1' }] },
        midnight: { label_ar: 'نصف الليل كيهك', units: [{ path: 'km1' }] },
        days: {
          '6': { label_ar: 'السبت', units: [{ path: 'kd1' }, { path: 'kd-slot', slot: 'difnar' }] },
        },
        difnar: {},
      },
    },
  },
};

describe('PsalmodyConfigService', () => {
  it('orders a night as the source prints it: عشية، نصف الليل، تسبحة اليوم، باكر', () => {
    const plan = service.plan(synthetic, { rite: 'annual', day: 6 });
    expect(plan.entries.map((e) => e.path)).toEqual(['v1', 'v2', 'm1', 'd1', 'd2', 'difnar-slot', 'd3', 'b1']);
  });

  it('places the day difnar in the source difnar slot, not at the end', () => {
    const plan = service.plan(synthetic, { rite: 'annual', day: 6, month: 1, dayOfMonth: 5 });
    expect(plan.entries.map((e) => e.path)).toEqual([
      'v1', 'v2', 'm1', 'd1', 'd2', 'difnar-slot', 'df-tout-5', 'd3', 'b1',
    ]);
  });

  it('reports a missing difnar entry instead of leaving the slot silent', () => {
    const plan = service.plan(synthetic, { rite: 'annual', day: 6, month: 1, dayOfMonth: 6 });
    expect(plan.missing.map((m) => m.label_ar)).toEqual(['الدفنار — توت 6']);
  });

  it('falls back to the annual morning doxology for a Kiahk night', () => {
    const plan = service.plan(synthetic, { rite: 'kiahk', day: 6 });
    expect(plan.entries.map((e) => e.path)).toEqual(['kv1', 'km1', 'kd1', 'kd-slot', 'b1']);
  });

  it('adds the feast psalis and doxologies only when asked', () => {
    const plain = service.plan(synthetic, { rite: 'annual', day: 6 });
    const withOccasions = service.plan(synthetic, { rite: 'annual', day: 6, includeOccasions: true });
    expect(plain.entries.some((e) => e.path === 'o1')).toBe(false);
    expect(withOccasions.entries[withOccasions.entries.length - 1].path).toBe('o1');
  });

  it('reports a missing day deck instead of dropping the day silently', () => {
    const plan = service.plan(synthetic, { rite: 'annual', day: 0 });
    expect(plan.missing.map((m) => m.label_ar)).toEqual(['تسبحة الأيام — الأحد']);
  });

  it('plans a real night from the shipped index with the difnar inside the day block', () => {
    const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const index = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'resources/content/psalmody/index.json'), 'utf-8'),
    ) as PsalmodyIndex;
    const plan = service.plan(index, { rite: 'annual', day: 6, month: 1, dayOfMonth: 5 });
    const paths = plan.entries.map((e) => e.path);
    const books = index.rites.annual.books;
    const slotRef = (books.days['6'].units as Array<{ path: string; slot?: string }>).find((u) => u.slot === 'difnar');
    const difnarRef = books.difnar['1'].days['5'] as unknown as { path: string };
    const morning = (books.morning?.units ?? []) as Array<{ path: string }>;
    const slot = paths.indexOf(slotRef!.path);
    expect(slot).toBeGreaterThan(0);
    // The difnar of the day sits right after the slot the source prints for it.
    expect(paths[slot + 1]).toBe(difnarRef.path);
    expect(paths[paths.length - 1]).toBe(morning[morning.length - 1].path);
    expect(plan.missing).toEqual([]);
  });
});
