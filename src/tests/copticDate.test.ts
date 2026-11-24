import { describe, it, expect } from 'vitest';
import { CopticDateService } from '../core/calendar/CopticDateService';

describe('CopticDateService', () => {
  const service = new CopticDateService();

  it('parses slash date format', () => {
    const res = service.parseDate('2/1');
    expect(res).toEqual({ day: 2, month: 1 });

    const resWithYear = service.parseDate('15/4/1740');
    expect(resWithYear).toEqual({ day: 15, month: 4, year: 1740 });
  });

  it('parses Arabic month name format', () => {
    const res = service.parseDate('1 توت 1740');
    expect(res).toEqual({ day: 1, month: 1, year: 1740 });
  });

  it('matches PHP isset for a null year and PHP string casts on invalid dates', () => {
    expect(service.parseDate({ day: 1, month: 1, year: null })).toEqual({ day: 1, month: 1 });
    expect(service.formatSearchLabel(0)).toBe('0');
    expect(service.formatSearchLabel(false)).toBe('');
  });

  it('formats verbal Coptic date', () => {
    const verbal = service.format({ day: 30, month: 10 }, 'verbal');
    expect(verbal).toBe('اليوم الثلاثون من شهر بؤونه');
  });

  it('formats search labels', () => {
    expect(service.formatSearchLabel({ day: 1, month: 1 }, 'short')).toBe('1 توت');
    expect(service.formatSearchLabel('1/1', 'verbal')).toBe('اليوم الأول من شهر توت');
  });

  it('returns month names correctly in Arabic and English', () => {
    expect(service.getMonthName(1)).toBe('توت');
    expect(service.getMonthNameEn(1)).toBe('Tout');
    expect(service.getMonthName(4)).toBe('كيهك');
    expect(service.getMonthName(13)).toBe('نسئ');
  });
});
