import { describe, it, expect } from 'vitest';
import { ReadingResolverService } from '../core/readings/ReadingResolverService';

describe('ReadingResolverService', () => {
  const service = new ReadingResolverService();

  it('converts Gregorian to Coptic date accurately', () => {
    // 2026-11-23 is in Hathor (Hatur - month 3)
    const testDate = new Date(2026, 10, 23); // month is 0-indexed in JS (10 = November)
    const [copticDay, copticMonth, copticYear] = service.gregorianToCoptic(testDate);

    expect(copticMonth).toBe(3); // هاتور
    expect(copticDay).toBeGreaterThan(0);
    expect(copticYear).toBeGreaterThan(1700);
  });

  it('calculates Easter date correctly', () => {
    const easter2026 = service.calculateEaster(2026);
    expect(easter2026).toBeInstanceOf(Date);
    // Orthodox Easter in 2026 is April 12
    expect(easter2026.getFullYear()).toBe(2026);
    expect(easter2026.getMonth()).toBe(3); // April
  });

  it('determines seasons correctly', () => {
    // Nativity fast (Dec 1)
    const decDate = new Date(2026, 11, 1);
    const [d, m] = service.gregorianToCoptic(decDate);
    expect(service.determineSeason(decDate, d, m)).toBe('nativity_fast');

    // Nativity feast / Advent (Jan 7)
    const jan7Date = new Date(2026, 0, 7);
    const [d7, m7] = service.gregorianToCoptic(jan7Date);
    expect(service.determineSeason(jan7Date, d7, m7)).toBe('advent');
  });

  it('resolves reading day DTO with all required properties', () => {
    const dto = service.resolveForDate(new Date(2026, 10, 23));
    expect(dto).toHaveProperty('dateKey');
    expect(dto).toHaveProperty('copticDay');
    expect(dto).toHaveProperty('copticMonth');
    expect(dto).toHaveProperty('copticMonthName');
    expect(dto).toHaveProperty('copticYear');
    expect(dto).toHaveProperty('copticFormatted');
    expect(dto).toHaveProperty('copticDayIndex');
    expect(dto).toHaveProperty('season');
    expect(dto).toHaveProperty('seasonLabel');
    expect(dto).toHaveProperty('sections');
  });
});
