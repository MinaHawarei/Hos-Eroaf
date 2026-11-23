import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPresentationFromUnit, loadSequencePresentation } from '@/services/presentationDataLoader';
import { ContentManager } from '../../electron/contentManager';

const root = process.cwd();
const contentDir = path.join(root, 'resources/content');
const temporary: string[] = [];
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const allFiles = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? allFiles(full) : [full];
});

afterEach(() => temporary.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

describe('real bundled content runtime integration', () => {
  it('resolves every indexed family id and builds non-empty slides for representative items', () => {
    const index = readJson(path.join(contentDir, 'navigation_index.json'));
    const manager = new ContentManager(contentDir);
    expect(Object.keys(index.families)).toEqual(expect.arrayContaining(['liturgy', 'readings_daily', 'readings_sundays', 'agpeya', 'hymns', 'feasts']));
    for (const [family, entries] of Object.entries(index.families) as [string, Array<{ id: string }>][]) {
      expect(entries.length, family).toBeGreaterThan(0);
      expect(() => manager.resolveSecureFilePath(family, `${entries[0].id}.json`), `${family} IPC whitelist`).not.toThrow();
      for (const item of entries) {
        expect(fs.existsSync(path.join(contentDir, family, `${item.id}.json`)), `${family}/${item.id}`).toBe(true);
      }
      const sample = entries[0];
      const unitPath = path.join(contentDir, family, `${sample.id}.json`);
      expect(fs.existsSync(unitPath), `${family}/${sample.id}`).toBe(true);
      const deck = loadPresentationFromUnit(readJson(unitPath));
      expect(deck.slides.some((slide) => slide.lines.length > 0), `${family}/${sample.id} produced no text lines`).toBe(true);
    }
  });

  it('resolves calendar candidates throughout leap and ordinary years without throwing', async () => {
    const { ReadingResolverService } = await import('@/core/readings/ReadingResolverService');
    const resolver = new ReadingResolverService();
    for (const year of [2024, 2025, 2026]) {
      const dayCount = year === 2024 ? 366 : 365;
      for (let day = 0; day < dayCount; day += 7) {
        const date = new Date(year, 0, 1 + day);
        expect(resolver.resolveForDate(date).copticMonth).toBeGreaterThanOrEqual(1);
        expect(resolver.getCandidateServices(date).length).toBeGreaterThan(0);
      }
    }
    // Nasie end-of-month boundaries (including a leap Coptic year) remain valid.
    expect(resolver.resolveForCopticDate(13, 6, 1743).copticMonth).toBe(13);
  });

  it('resolves every sequence id and confirms each live unit or explicit placeholder', () => {
    const manager = new ContentManager(contentDir);
    const sequences = allFiles(path.join(contentDir, 'sequences')).filter((p) => !p.endsWith('placeholders.json'));
    expect(sequences.length).toBeGreaterThan(0);
    for (const file of sequences) {
      const sequence = readJson(file);
      expect(manager.getSequence(sequence.id), sequence.id).not.toBeNull();
      for (const entry of sequence.entries) {
        if (entry.status === 'missing' || !entry.unit_id) {
          expect(entry.status === 'missing' || typeof entry.missingReason === 'string' || typeof entry.conditions?.type === 'string').toBe(true);
          continue;
        }
        expect(manager.getUnitById(entry.unit_id), `${sequence.id}: ${entry.unit_id}`).not.toBeNull();
      }
    }
  });

  it('assembles non-empty decks for each concrete liturgy sequence through the real content reader', async () => {
    const manager = new ContentManager(contentDir);
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { electronAPI: { content: {
      getSequence: async (id: string) => manager.getSequence(id),
      getUnitById: async (id: string) => manager.getUnitById(id),
    } } } });
    try {
      for (const id of ['liturgy_st_basil', 'liturgy_st_gregory', 'liturgy_st_cyril']) {
        const deck = await loadSequencePresentation(id);
        expect(deck?.slides.some((slide) => slide.lines.length > 0), id).toBe(true);
      }
    } finally {
      if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
      else delete (globalThis as { window?: unknown }).window;
    }
  });

  it('upgrades an old user snapshot safely, including additions, replacements, customizations, and removals', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hos-erof-seed-'));
    temporary.push(dir);
    const old = path.join(dir, 'old');
    const bundle = path.join(dir, 'bundle');
    const user = path.join(dir, 'user');
    for (const p of [old, bundle, user]) fs.mkdirSync(path.join(p, 'liturgy'), { recursive: true });
    fs.writeFileSync(path.join(old, 'liturgy', 'changed.json'), '{"v":1}');
    fs.writeFileSync(path.join(old, 'liturgy', 'custom.json'), '{"v":1}');
    fs.writeFileSync(path.join(old, 'liturgy', 'removed.json'), '{"v":1}');
    fs.writeFileSync(path.join(bundle, 'liturgy', 'changed.json'), '{"v":2}');
    fs.writeFileSync(path.join(bundle, 'liturgy', 'custom.json'), '{"v":2}');
    fs.writeFileSync(path.join(bundle, 'liturgy', 'added.json'), '{"v":1}');
    // Seed the old installation and record its baseline hashes.
    const first = new ContentManager(user, old);
    first.ensureContentSeeded();
    fs.writeFileSync(path.join(user, 'liturgy', 'custom.json'), '{"v":"user"}');
    const upgrade = new ContentManager(user, bundle);
    upgrade.ensureContentSeeded();
    expect(readJson(path.join(user, 'liturgy', 'changed.json')).v).toBe(2);
    expect(readJson(path.join(user, 'liturgy', 'added.json')).v).toBe(1);
    expect(readJson(path.join(user, 'liturgy', 'custom.json')).v).toBe('user');
    expect(fs.existsSync(path.join(user, 'liturgy', 'removed.json'))).toBe(false);
  });

  it('derives the family entry slots from the bundled navigation index', () => {
    const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    const dashboard = fs.readFileSync(path.join(root, 'src/pages/Dashboard.tsx'), 'utf8');
    expect(app).toContain('ContentFamilyPage');
    expect(dashboard).toContain('getNavigationIndex()');
    expect(dashboard).toContain('contentFamilies.map');
    expect(dashboard).toContain('listSequences()');
    expect(dashboard).toContain('services.map');
  });
});
