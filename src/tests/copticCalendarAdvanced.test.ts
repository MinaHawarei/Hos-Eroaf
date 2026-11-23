import { describe, it, expect } from 'vitest';
import { CopticDateService } from '../core/calendar/CopticDateService';
import { ReadingResolverService } from '../core/readings/ReadingResolverService';

describe('Coptic Calendar & Alexandrian Easter Advanced Computations', () => {
  const resolver = new ReadingResolverService();

  describe('Coptic Leap Years & Nasie Days', () => {
    it('identifies Coptic leap years where (year % 4 === 3)', () => {
      expect(CopticDateService.isCopticLeapYear(1739)).toBe(true);
      expect(CopticDateService.isCopticLeapYear(1740)).toBe(false);
      expect(CopticDateService.isCopticLeapYear(1741)).toBe(false);
      expect(CopticDateService.isCopticLeapYear(1742)).toBe(false);
      expect(CopticDateService.isCopticLeapYear(1743)).toBe(true);
    });

    it('returns 6 days for Nasie in leap years and 5 in non-leap years', () => {
      expect(CopticDateService.getNasieDays(1739)).toBe(6);
      expect(CopticDateService.getNasieDays(1740)).toBe(5);
      expect(CopticDateService.getNasieDays(1743)).toBe(6);
    });

    it('handles exact roundtrip between Gregorian and Coptic dates', () => {
      const dates = [
        new Date(2024, 0, 7),  // Jan 7, 2024 (Nativity)
        new Date(2024, 8, 11), // Sep 11, 2024 (Nayrouz)
        new Date(2025, 3, 20), // Apr 20, 2025
        new Date(2026, 10, 23), // Nov 23, 2026
        new Date(2027, 8, 12), // Sep 12, 2027 (Nayrouz after 6th Nasie)
      ];

      for (const d of dates) {
        const coptic = CopticDateService.gregorianToCoptic(d);
        const greg = CopticDateService.copticToGregorian(coptic.day, coptic.month, coptic.year);
        expect(greg.getFullYear()).toBe(d.getFullYear());
        expect(greg.getMonth()).toBe(d.getMonth());
        expect(greg.getDate(), d.toISOString()).toBe(d.getDate());
      }

      for (const day of [1, 5, 6]) {
        const nasie = CopticDateService.copticToGregorian(day, 13, 1739);
        expect(CopticDateService.gregorianToCoptic(nasie)).toEqual({ day, month: 13, year: 1739 });
      }
    });
  });

  describe('Alexandrian Easter Computus Across Multiple Years', () => {
    it('computes verified Orthodox Easter dates across 2024-2028', () => {
      // 2024: May 5
      const e2024 = resolver.calculateEaster(2024);
      expect(e2024.getMonth()).toBe(4); // May (0-indexed 4)
      expect(e2024.getDate()).toBe(5);

      // 2025: April 20
      const e2025 = resolver.calculateEaster(2025);
      expect(e2025.getMonth()).toBe(3); // April (0-indexed 3)
      expect(e2025.getDate()).toBe(20);

      // 2026: April 12
      const e2026 = resolver.calculateEaster(2026);
      expect(e2026.getMonth()).toBe(3); // April
      expect(e2026.getDate()).toBe(12);

      // 2027: May 2
      const e2027 = resolver.calculateEaster(2027);
      expect(e2027.getMonth()).toBe(4); // May
      expect(e2027.getDate()).toBe(2);

      // 2028: April 16
      const e2028 = resolver.calculateEaster(2028);
      expect(e2028.getMonth()).toBe(3); // April
      expect(e2028.getDate()).toBe(16);
    });

    it('derives movable feast dates with correct offsets from Easter', () => {
      const feasts2026 = resolver.getMovableFeasts(2026);
      const feastMap = Object.fromEntries(feasts2026.map(f => [f.key, f]));

      // Easter is April 12, 2026
      expect(feastMap.easter_resurrection.date.getDate()).toBe(12);
      expect(feastMap.easter_resurrection.date.getMonth()).toBe(3);

      // Palm Sunday is 7 days before Easter (April 5, 2026)
      expect(feastMap.palm_sunday.date.getDate()).toBe(5);
      expect(feastMap.palm_sunday.date.getMonth()).toBe(3);

      // Good Friday is 2 days before Easter (April 10, 2026)
      expect(feastMap.good_friday.date.getDate()).toBe(10);

      // Ascension is 39 days after Easter (May 21, 2026)
      expect(feastMap.ascension.date.getDate()).toBe(21);
      expect(feastMap.ascension.date.getMonth()).toBe(4); // May

      // Pentecost is 49 days after Easter (May 31, 2026)
      expect(feastMap.pentecost.date.getDate()).toBe(31);
      expect(feastMap.pentecost.date.getMonth()).toBe(4);
    });
  });

  describe('Precedence Rules', () => {
    it('recognizes Dominical feasts overriding ordinary weekdays', () => {
      // Nayrouz: Sep 11, 2026 (1 Tout)
      const nayrouzDate = new Date(2026, 8, 11);
      const res = resolver.resolveForDate(nayrouzDate);
      expect(res.isDominicalFeast).toBe(true);
      expect(res.feastName).toContain('عيد النيروز');
    });

    it('recognizes Feast of the Cross (17 Tout)', () => {
      // 17 Tout 1743 AM is Sep 27, 2026
      const crossDate = new Date(2026, 8, 27);
      const res = resolver.resolveForDate(crossDate);
      expect(res.isDominicalFeast).toBe(true);
      expect(res.feastName).toContain('عيد الصليب');
    });
  });
});
