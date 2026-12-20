import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AgpeyaIndex,
  IncenseIndex,
  PrologueIndex,
  ServiceConfigService,
} from '../core/services/ServiceConfigService';

const contentDir = path.join(process.cwd(), 'resources', 'content');
const serviceConfig = new ServiceConfigService();

const agpeyaIndex = JSON.parse(fs.readFileSync(path.join(contentDir, 'agpeya', 'index.json'), 'utf-8')) as AgpeyaIndex;
const incenseIndex = JSON.parse(fs.readFileSync(path.join(contentDir, 'incense', 'index.json'), 'utf-8')) as IncenseIndex;
const prologueIndex = JSON.parse(fs.readFileSync(path.join(contentDir, 'liturgy', 'prologue', 'index.json'), 'utf-8')) as PrologueIndex;

function readUnit(category: string, rel: string): Record<string, any> {
  return JSON.parse(fs.readFileSync(path.join(contentDir, category, rel), 'utf-8'));
}

function copticChars(text: string): number {
  return [...text].filter(ch => ch >= '\u2c80' && ch <= '\u2cff').length;
}

function arabicChars(text: string): number {
  return [...text].filter(ch => ch >= '\u0600' && ch <= '\u06ff' && !'،؛؟'.includes(ch)).length;
}

describe('Agpeya content', () => {
  it('indexes the hours of the Agpeya', () => {
    expect(agpeyaIndex.hours.length).toBeGreaterThanOrEqual(11);
    const ids = agpeyaIndex.hours.map(hour => hour.id);
    for (const expected of ['prime', 'terce', 'sext', 'none', 'vespers', 'compline', 'midnight']) {
      expect(ids).toContain(expected);
    }
  });

  it('every indexed hour has units that exist and carry text', () => {
    for (const hour of agpeyaIndex.hours) {
      expect(hour.files.length).toBeGreaterThan(5);
      for (const rel of hour.files) {
        const unit = readUnit('agpeya', rel);
        expect(typeof unit.title).toBe('string');
        expect(Array.isArray(unit.content)).toBe(true);
        const lines = unit.content.flatMap((block: any) => [...(block.text_ar ?? []), ...(block.text_ar_co ?? []), ...(block.text_co ?? [])]);
        expect(lines.length).toBeGreaterThan(0);
        // The text sits in the unit file; the deck provenance was removed at the owner's request.
        expect(unit.source).toBeUndefined();
      }
    }
  });
});

describe('Incense services', () => {
  it('indexes both vespers and matins', () => {
    const kinds = new Set(incenseIndex.services.map(service => service.kind));
    expect(kinds.has('vespers')).toBe(true);
    expect(kinds.has('matins')).toBe(true);
    expect(incenseIndex.services.length).toBeGreaterThanOrEqual(50);
  });

  it('every indexed service has units that exist and carry text', () => {
    for (const service of incenseIndex.services) {
      expect(service.files.length).toBeGreaterThan(5);
      for (const rel of service.files) {
        const unit = readUnit('incense', rel);
        expect(Array.isArray(unit.content)).toBe(true);
        expect(unit.source).toBeUndefined();
      }
    }
  });

  it('picks the service that matches the day', () => {
    const epiphany = serviceConfig.incense(incenseIndex, 'vespers', { season: 'annual', month: 5, day: 11 });
    expect(epiphany.entry?.id).toBe('vespers-epiphany');
    expect(epiphany.exact).toBe(true);

    const kiahk = serviceConfig.incense(incenseIndex, 'vespers', { season: 'kiahk', month: 4, day: 10 });
    expect(kiahk.entry?.id).toBe('vespers-kiahk');

    const lent = serviceConfig.incense(incenseIndex, 'matins', { season: 'great_lent', month: 8, day: 4 });
    expect(lent.entry?.id).toBe('matins-lent-weekend');

    const nativityEve = serviceConfig.incense(incenseIndex, 'matins', { season: 'annual', month: 4, day: 28 });
    expect(nativityEve.entry?.id).toBe('matins-nativity-eve');
  });

  it('says so plainly when the day has no exact deck', () => {
    const noDeck = serviceConfig.incense(incenseIndex, 'vespers', { season: 'annual', month: 8, day: 12 });
    expect(noDeck.exact).toBe(false);
    expect(noDeck.entry).not.toBeNull();
    expect(noDeck.note.length).toBeGreaterThan(0);
  });
});

describe('Liturgy prologue', () => {
  it('holds the parts that come before «مجدا و اكراما»', () => {
    expect(prologueIndex.prologues.length).toBeGreaterThanOrEqual(20);
    const annual = prologueIndex.prologues.find(entry => entry.id === 'annual-a');
    expect(annual).toBeTruthy();
    const titles = (annual?.files ?? []).map(rel => readUnit('liturgy/prologue', rel).title as string);
    expect(titles.some(title => title.includes('تقديم الحمل'))).toBe(true);
    expect(titles.some(title => title.includes('آبيناف شوبي'))).toBe(true);
    expect(titles.some(title => title.includes('مجدا'))).toBe(false);
  });

  it('picks the prologue of the day', () => {
    const nativity = serviceConfig.prologue(prologueIndex, { season: 'annual', month: 4, day: 29 });
    expect(nativity.entry?.id).toBe('nativity');

    const ordinary = serviceConfig.prologue(prologueIndex, { season: 'annual', month: 2, day: 12 });
    expect(ordinary.entry?.id).toBe('annual-a');

    const lent = serviceConfig.prologue(prologueIndex, { season: 'great_lent', month: 8, day: 4 });
    expect(lent.entry?.id).toBe('lent-weekend');
  });
});

describe('column assignment', () => {
  const sample = [
    ...agpeyaIndex.hours.flatMap(hour => hour.files.map(rel => ['agpeya', rel] as const)),
    ...incenseIndex.services.flatMap(service => service.files.map(rel => ['incense', rel] as const)),
    ...prologueIndex.prologues.flatMap(entry => entry.files.map(rel => ['liturgy/prologue', rel] as const)),
  ];


  it('keeps «الليلويا» out of the Arabic column and «هلليلويا» out of the arabized one', () => {
    // «الليلويا» معرّب و«هلليلويا» عربي (مينا، ٢٠ ديسمبر). الجملة العربية اللي فيها
    // الكلمة المعرّبة جوه سياق عربي تفضل عربية، فبنفحص الكلمة لوحدها.
    const wrong: string[] = [];
    for (const [category, rel] of sample) {
      const unit = readUnit(category, rel);
      for (const block of unit.content ?? []) {
        for (const line of block.text_ar ?? []) {
          if (/^الليلويا[.،!\s]*$/.test(String(line).trim())) {
            wrong.push(`${category}/${rel} arabic: ${String(line).slice(0, 40)}`);
          }
        }
        for (const line of block.text_ar_co ?? []) {
          const text = String(line);
          if (/هلليلويا|هللويا/.test(text) && !/الليلويا/.test(text)) {
            wrong.push(`${category}/${rel} arabized: ${text.slice(0, 40)}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('never leaves an Arabic-only line in the Coptic column, or a Coptic line in the Arabic column', () => {
    let checked = 0;
    for (const [category, rel] of sample) {
      const unit = readUnit(category, rel);
      for (const block of unit.content ?? []) {
        for (const line of block.text_co ?? []) {
          const text = String(line);
          if (arabicChars(text) > 0 && copticChars(text) === 0) {
            throw new Error(`Arabic line in the Coptic column: ${category}/${rel} — ${text.slice(0, 60)}`);
          }
        }
        for (const line of block.text_ar ?? []) {
          const text = String(line);
          if (copticChars(text) > 0 && arabicChars(text) === 0) {
            throw new Error(`Coptic line in the Arabic column: ${category}/${rel} — ${text.slice(0, 60)}`);
          }
        }
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(1000);
  });
});
