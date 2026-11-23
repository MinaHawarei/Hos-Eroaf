import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { loadPresentationFromUnit } from '../services/presentationDataLoader';
import { LiturgicalUnitJSON } from '../types';

describe('Liturgical Unit Schema & Application Integration', () => {
  const stagingDir = path.join(process.cwd(), 'content-staging');
  const navIndexPath = path.join(stagingDir, 'navigation_index.json');

  it('navigation_index.json is valid and covers liturgical families', () => {
    expect(fs.existsSync(navIndexPath)).toBe(true);
    const nav = JSON.parse(fs.readFileSync(navIndexPath, 'utf-8'));
    expect(nav.version).toBe('1.0.0');
    expect(nav.total_units).toBeGreaterThan(10000);
    expect(Object.keys(nav.families)).toEqual(
      expect.arrayContaining(['agpeya', 'feasts', 'hymns', 'liturgy', 'readings_daily', 'readings_sundays'])
    );
    expect(nav.groups.filter((group: any) => group.showOnHome).map((group: any) => group.id)).toEqual([
      'divine-liturgy', 'katameros', 'tasbeha', 'agpeya', 'liturgical-services',
    ]);
    expect(nav.families.liturgy.every((item: any) => item.parent === 'divine-liturgy' && item.showOnHome === false)).toBe(true);
  });

  it('loads row-v2 units with same-row languages into the presentation adapter', () => {
    const rowUnitPath = path.join(stagingDir, 'row-v2', 'feasts', fs.readdirSync(path.join(stagingDir, 'row-v2', 'feasts')).find((f) => f.endsWith('.json'))!);
    const unit: LiturgicalUnitJSON = JSON.parse(fs.readFileSync(rowUnitPath, 'utf-8'));
    expect(unit.schemaVersion).toBe('2.0.0');
    expect((unit.content[0] as any).rows).toBeInstanceOf(Array);
    expect(loadPresentationFromUnit(unit).slides.length).toBeGreaterThanOrEqual(1);
  });

  it('converts a liturgical unit into presentation slides seamlessly', () => {
    const sampleUnit: LiturgicalUnitJSON = {
      schemaVersion: '1.0.0',
      id: 'test-unit-01',
      family: 'feasts',
      type: 'prayer',
      titles: { ar: 'صلاة التجربة' },
      speaker: 'الكاهن',
      style: 1,
      intonation: 'أدام',
      conclusion: 'آمين',
      has_coptic: true,
      content: [
        {
          speaker: 'الكاهن',
          text_ar: ['المجد لله في الأعالي'],
          text_co: ['Ⲇⲟⲝⲁ ⲉⲛ ⲩⲯⲓⲥⲧⲟⲓⲥ Ⲑⲉⲱ'],
          text_ar_co: ['ذوكصا إن إبسستيس ثيئو'],
        },
      ],
      lines: [
        { id: 0, lang_type: 'arabic', text: 'المجد لله في الأعالي', speaker: 'الكاهن' },
        { id: 1, lang_type: 'coptic', text: 'Ⲇⲟⲝⲁ ⲉⲛ ⲩⲯⲓⲥⲧⲟⲓⲥ Ⲑⲉⲱ', speaker: 'الكاهن' },
      ],
    };

    const pres = loadPresentationFromUnit(sampleUnit, '01-01');
    expect(pres.dayKey).toBe('01-01');
    expect(pres.sections.length).toBe(1);
    expect(pres.sections[0].id).toBe('test-unit-01');
    expect(pres.sections[0].name_ar).toBe('صلاة التجربة');
    expect(pres.slides.length).toBe(1);
    expect(pres.slides[0].id).toBe('slide-test-unit-01');
    expect(pres.slides[0].has_coptic).toBe(true);
    expect(pres.slides[0].intonation).toBe('أدام');
    expect(pres.slides[0].conclusion).toBe('آمين');
  });

  it('validates a real extracted unit from content-staging', () => {
    const feastsDir = path.join(stagingDir, 'feasts');
    const files = fs.readdirSync(feastsDir).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);

    const firstFile = path.join(feastsDir, files[0]);
    const unit: LiturgicalUnitJSON = JSON.parse(fs.readFileSync(firstFile, 'utf-8'));

    expect(unit.schemaVersion).toBe('1.0.0');
    expect(unit.id).toBeDefined();
    expect(unit.titles).toBeDefined();
    expect(unit.content).toBeInstanceOf(Array);
    expect(unit.lines).toBeInstanceOf(Array);

    const pres = loadPresentationFromUnit(unit);
    expect(pres.slides.length).toBeGreaterThanOrEqual(1);
  });
});
