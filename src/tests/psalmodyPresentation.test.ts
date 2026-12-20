import { afterAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ReadingLineAssembler } from '../core/presentation/ReadingLineAssembler';

vi.mock('electron', () => ({ app: {} }));

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const psalmodySource = path.join(repoRoot, 'resources/content/psalmody');

const tempDirs: string[] = [];
function makeContentDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hos-psalmody-'));
  tempDirs.push(dir);
  fs.cpSync(psalmodySource, path.join(dir, 'psalmody'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'empty'), { recursive: true });
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

async function compose(selection: Record<string, unknown>) {
  const { ContentManager } = await import('../../electron/contentManager');
  const dir = makeContentDir();
  const manager = new ContentManager(dir, path.join(dir, 'empty'));
  const data = manager.getPsalmody(selection as never);
  if (!data) throw new Error('no psalmody data');
  return Object.entries(data as Record<string, any>).map(([key, section]) => {
    const parts = Array.isArray(section.content) ? section.content : [];
    let lines: any[] = [];
    for (const [index, part] of parts.entries()) {
      lines = lines.concat(ReadingLineAssembler.buildLines(part, String(index)));
    }
    return { key, title: String(section.title), lines };
  });
}

describe('psalmody composition', () => {
  it('composes an annual Saturday night: عشية، نصف الليل، تسبحة السبت، دفنار اليوم، باكر', async () => {
    const sections = await compose({ rite: 'annual', day: 6, month: 4, dayOfMonth: 25 });
    // 5 عشية + 16 نصف الليل + 22 تسبحة السبت + 1 دفنار اليوم + 10 باكر
    expect(sections).toHaveLength(54);
    expect(sections[0].title.startsWith('عشية —')).toBe(true);
    expect(sections[5].title.startsWith('نصف الليل —')).toBe(true);
    const difnarIndex = sections.findIndex((s) => s.title === 'السبت — الدفنار');
    expect(difnarIndex).toBeGreaterThan(0);
    expect(sections[difnarIndex + 1].title).toBe('الدفنار — كيهك 25');
    expect(sections[sections.length - 1].title.startsWith('باكر —')).toBe(true);
  });

  it('composes the Kiahk Saturday vigil with both Saturday decks', async () => {
    const sections = await compose({ rite: 'kiahk', day: 6, month: 4, dayOfMonth: 25 });
    // 86 (عشية السبت 64 + نصف ليل السبت 22) + دفنار + 10 باكر.
    // ليلة السبت في كيهك لها ترتيبها الخاص، فلا تُضاف إليها عشية ونصف الليل العامّان:
    // الأنبا تكلا «١٩- التسبحة الكيهكية» (التسبحة الكيهكية = ترتيب السنة + إضافات كيهكية)،
    // ودليل دير الأنبا بيشوي «ليلة السبت: تسبحة السبت مع الترتيب الكيهكي الخاص».
    expect(sections).toHaveLength(97);
    expect(sections.some((s) => s.title.startsWith('السبت (عشية) —'))).toBe(true);
    expect(sections.some((s) => s.title.startsWith('السبت (نصف الليل) —'))).toBe(true);
    expect(sections.some((s) => s.title === 'الدفنار — كيهك 25')).toBe(true);
  });

  it('composes a Kiahk weekday night from the Kiahk midnight deck', async () => {
    const sections = await compose({ rite: 'kiahk', day: 3, month: 4, dayOfMonth: 12 });
    // 5 عشية + 35 نصف الليل + 18 الأربعاء + دفنار + 10 باكر
    expect(sections).toHaveLength(69);
    expect(sections[5].title.startsWith('نصف الليل كيهك —')).toBe(true);
    expect(sections.some((s) => s.title === 'الدفنار — كيهك 12')).toBe(true);
  });

  it('leaves a visible missing marker for the difnar entry the source does not have', async () => {
    const sections = await compose({ rite: 'annual', day: 0, month: 2, dayOfMonth: 1 });
    const marker = sections.find((s) => s.title.startsWith('[ناقص] الدفنار — بابه 1'));
    expect(marker).toBeDefined();
    expect(marker!.lines.length).toBeGreaterThan(0);
  });

  it('gives every section real text to show', async () => {
    const sections = await compose({ rite: 'annual', day: 6, month: 1, dayOfMonth: 5 });
    const empty = sections.filter((s) => s.lines.length === 0).map((s) => s.title);
    expect(empty).toEqual([]);
  });

  it('finds psalmody text in the content search, labelled as التسبحة', async () => {
    const { ContentManager } = await import('../../electron/contentManager');
    const dir = makeContentDir();
    const manager = new ContentManager(dir, path.join(dir, 'empty'));
    const results = manager.search('فلنسبح للرب', 'liturgy', 20);
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.label.startsWith('تسبحة — '))).toBe(true);
  });
});
