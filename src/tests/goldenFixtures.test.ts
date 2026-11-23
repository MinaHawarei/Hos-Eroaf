import { describe, it, expect } from 'vitest';
import golden from './fixtures/golden.json';
import { ArabicNormalizer } from '../core/utils/ArabicNormalizer';
import { ReadingLineAssembler } from '../core/presentation/ReadingLineAssembler';
import { CopticDateService } from '../core/calendar/CopticDateService';
import { ReadingResolverService } from '../core/readings/ReadingResolverService';

describe('Golden Fixtures (PHP vs TypeScript parity)', () => {
  const copticDateService = new CopticDateService();
  const readingResolver = new ReadingResolverService();

  it('matches ArabicNormalizer output exactly against old PHP implementation', () => {
    for (const [key, testCase] of Object.entries(golden.normalizer)) {
      const tsOutput = ArabicNormalizer.normalize(testCase.input);
      expect(tsOutput, `Failed for case: ${key}`).toBe(testCase.output);
    }
  });

  it('matches ReadingLineAssembler output exactly against old PHP implementation', () => {
    for (const [index, testCase] of golden.assembler.entries()) {
      const tsOutput = ReadingLineAssembler.buildLines(testCase.input as any);
      expect(tsOutput, `Failed for assembler item: ${index}`).toEqual(testCase.output);
    }
  });

  it('matches CopticDateService formatting and verbal output exactly against PHP', () => {
    for (const testCase of golden.coptic_dates) {
      const formatted = copticDateService.format(testCase.date, testCase.format as any);
      expect(formatted, `Format failed for ${testCase.date}`).toBe(testCase.formatted);

      const searchLabel = copticDateService.formatSearchLabel(
        testCase.date,
        testCase.format === 'short' ? 'short' : 'verbal'
      );
      expect(searchLabel, `Search label failed for ${testCase.date}`).toBe(testCase.searchLabel);
    }
  });

  it('matches Coptic day words (1-31) and month names (1-13) exactly against PHP', () => {
    for (let day = 1; day <= 31; day++) {
      const dayWord = copticDateService.getDayWord(day);
      expect(dayWord).toBe((golden.day_words as any)[day]);
    }

    for (let month = 1; month <= 13; month++) {
      const monthName = copticDateService.getMonthName(month);
      expect(monthName).toBe((golden.month_names as any)[month]);
    }
  });

  it('matches Gregorian to Coptic conversion (leap years and non-leap years) against PHP', () => {
    for (const [dateStr, expected] of Object.entries(golden.calendar)) {
      const [year, month, day] = dateStr.split('-').map(Number);
      const [cDay, cMonth, cYear] = readingResolver.gregorianToCoptic(new Date(year, month - 1, day));

      expect(cDay, `Coptic day mismatch for ${dateStr}`).toBe(expected.copticDay);
      expect(cMonth, `Coptic month mismatch for ${dateStr}`).toBe(expected.copticMonth);
      expect(cYear, `Coptic year mismatch for ${dateStr}`).toBe(expected.copticYear);
    }
  });
});
