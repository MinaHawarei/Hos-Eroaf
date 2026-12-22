import { describe, expect, it } from 'vitest';
import { massResumeIndex, massSegments, segmentsFor } from '@/presentation/segments/mass';
import { resolveActions, indexOfSegmentStart } from '@/presentation/segments/resolveActions';
import { routeFor } from '@/presentation/segments/routes';
import { displayLabel } from '@/presentation/labels';
import type { PlayerPosition } from '@/presentation/segments/types';

const MASS_DECK = [{ section_name: 'المزمور التاسع عشر' }, { section_name: 'لحن البركة' }, { section_name: 'قراءة' }, { section_name: 'مجداً وإكراماً' }];
const AGPEYA_DECK = Array.from({ length: 12 }, (_, i) => ({ section_name: `مزمور ${i}` }));
const INCENSE_DECK = Array.from({ length: 10 }, (_, i) => ({ section_name: `بخور ${i}` }));

const ordinary = { season: 'annual', dayName: 'الأحد' };
const fasting = { season: 'great_lent', dayName: 'الأربعاء' };

const position = (over: Partial<PlayerPosition>): PlayerPosition => ({
  service: 'liturgy',
  slide: { section_name: 'مقدمة' },
  slideIndex: 3,
  slideCount: 20,
  pageIndex: 0,
  pageCount: 2,
  ...over,
});

describe('segment model', () => {
  it('opens the hours the day calls for', () => {
    const start = { section_name: 'لحن البركة' };
    const ordinaryActions = resolveActions(massSegments(ordinary), MASS_DECK, position({ slide: start, slideIndex: 1, pageIndex: 0 }));
    const fastingActions = resolveActions(massSegments(fasting), MASS_DECK, position({ slide: start, slideIndex: 1, pageIndex: 0 }));
    const lastPage = position({ slide: start, slideIndex: 1, pageIndex: 1 });
    const ordinaryEnd = resolveActions(massSegments(ordinary), MASS_DECK, lastPage).find(a => a.id === 'open-hours');
    const fastingEnd = resolveActions(massSegments(fasting), MASS_DECK, lastPage).find(a => a.id === 'open-hours');
    expect(ordinaryEnd?.destination).toEqual({ service: 'agpeya', hour: 'liturgy-3-6' });
    expect(fastingEnd?.destination).toEqual({ service: 'agpeya', hour: 'liturgy-3-compline' });
  });

  it('offers the way back to matins only at the mass start', () => {
    const start = { section_name: 'لحن البركة' };
    const ids = resolveActions(massSegments(ordinary), MASS_DECK, position({ slide: start, slideIndex: 1, pageIndex: 0 })).map(a => a.id);
    expect(ids).toEqual(['back-to-matins']);
    expect(resolveActions(massSegments(ordinary), MASS_DECK, position({ slide: start, slideIndex: 1, pageIndex: 1 })).map(a => a.id)).toEqual(['open-hours']);
  });

  it('hands the mass back at the end of the hours, and nowhere else', () => {
    const atEnd = position({ service: 'agpeya', slideIndex: 11, slideCount: 12, pageIndex: 1, pageCount: 2 });
    const ids = resolveActions(segmentsFor(ordinary), AGPEYA_DECK, atEnd).map(a => a.id);
    expect(ids).toEqual(['resume-mass']);
    expect(resolveActions(segmentsFor(ordinary), AGPEYA_DECK, position({ service: 'agpeya', slideIndex: 10, slideCount: 12, pageIndex: 1, pageCount: 2 }))).toEqual([]);
  });

  it('hands the incense service to the mass when it finishes', () => {
    const ids = resolveActions(segmentsFor(ordinary), INCENSE_DECK, position({ service: 'incense', slideIndex: 9, slideCount: 10, pageIndex: 1, pageCount: 2 })).map(a => a.id);
    expect(ids).toEqual(['continue-to-liturgy']);
  });

  it('resumes the mass at مجداً وإكراماً whatever its diacritics', () => {
    const deck = [{ section_name: 'لحن البركة' }, { section_name: 'أرباع الناقوس' }, { section_name: 'مجداً وإكراماً' }, { section_name: 'يقول الشماس' }];
    expect(massResumeIndex(deck, ordinary)).toBe(2);
    expect(indexOfSegmentStart(massSegments(ordinary), deck, 'mass-of-the-word')).toBe(2);
    expect(massResumeIndex([{ section_name: 'مقدمة' }], ordinary)).toBe(0);
  });

  it('carries the day to the next service', () => {
    const day = { season: 'annual', dayName: 'الأحد', dayKey: '0', month: 4, day: 12 };
    expect(routeFor({ service: 'agpeya', hour: 'liturgy-3-6' }, day)).toBe('/presentation/agpeya?season=annual&month=4&day=12&dayName=%D8%A7%D9%84%D8%A3%D8%AD%D8%AF&hour=liturgy-3-6&from=mass');
    expect(routeFor({ service: 'liturgy', start: 'mass' }, day)).toContain('start=mass');
    expect(routeFor({ service: 'liturgy', start: 'mass' }, day)).toContain('dayKey=day-4-12');
    expect(routeFor({ service: 'incense', kind: 'matins' }, day)).toContain('kind=matins');
  });

  it('says لحن البركة where the piece is titled with its rubric', () => {
    const long = 'لحن البركة يُرتَل قبل صلاة السواعيعند ارتداء — نيم بيف شيري إممونوجينيس نيم';
    expect(displayLabel(long)).toBe('لحن البركة');
    expect(displayLabel('لحن البركة يُرتَل قبل صلاة السواعي\u000bعند ارتداء الكهنة و الشمامسة لتونهم')).toBe('لحن البركة');
    expect(displayLabel('مجداً وإكراماً')).toBe('مجداً وإكراماً');
    expect(displayLabel(undefined)).toBe('');
  });

  it('carries the mockup wording on both hand-offs', () => {
    const [prep] = massSegments(ordinary);
    const hours = massSegments(ordinary).find(s => s.id === 'hours-before-mass');
    expect(prep.endAction?.hint).toBe('الانتقال إلى صلوات السواعي لهذا اليوم');
    expect(hours?.endAction?.hint).toBe('يبدأ القداس من «مجداً وإكراماً»');
  });
});
