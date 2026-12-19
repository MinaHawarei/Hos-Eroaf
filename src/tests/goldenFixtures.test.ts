import { describe, it, expect } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import golden from './fixtures/golden.json';
import { ArabicNormalizer } from '../core/utils/ArabicNormalizer';
import { ReadingLineAssembler } from '../core/presentation/ReadingLineAssembler';
import { CopticDateService } from '../core/calendar/CopticDateService';
import { ReadingResolverService } from '../core/readings/ReadingResolverService';
import { LiturgyConfigService } from '../core/liturgy/LiturgyConfigService';
import { ContentSearchService } from '../core/search/ContentSearchService';

describe('Golden Fixtures (PHP vs TypeScript parity)', () => {
  const copticDateService = new CopticDateService();
  const readingResolver = new ReadingResolverService();
  const liturgyConfigService = new LiturgyConfigService();
  const contentSearchService = new ContentSearchService(copticDateService);

  const contentDir = path.join(process.cwd(), 'resources/content');
  const fileProvider = {
    getLiturgyFiles: () => {
      const dir = path.join(contentDir, 'liturgy');
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(filename => ({
        filename,
        content: JSON.parse(fs.readFileSync(path.join(dir, filename), 'utf-8'))
      }));
    },
    getLectionaryFiles: () => {
      const dir = path.join(contentDir, 'lectionary');
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(filename => ({
        filename,
        content: JSON.parse(fs.readFileSync(path.join(dir, filename), 'utf-8'))
      }));
    },
    // Synaxarium lives at synaxarium/<month>/<day>.json; older drops used flat NNN.json files.
    getSynaxariumFiles: () => {
      const dir = path.join(contentDir, 'lectionary', 'synaxarium');
      if (!fs.existsSync(dir)) return [];
      const files: string[] = [];
      for (const entry of fs.readdirSync(dir).sort()) {
        const full = path.join(dir, entry);
        if (entry.endsWith('.json')) {
          files.push(entry);
          continue;
        }
        if (!fs.statSync(full).isDirectory()) continue;
        for (const day of fs.readdirSync(full).filter(f => f.endsWith('.json')).sort()) {
          files.push(`${entry}/${day}`);
        }
      }
      return files.map(filename => ({
        filename,
        content: JSON.parse(fs.readFileSync(path.join(dir, filename), 'utf-8'))
      }));
    }
  };

  it('matches ArabicNormalizer output exactly against old PHP implementation', () => {
    for (const [key, testCase] of Object.entries(golden.normalizer)) {
      const tsOutput = ArabicNormalizer.normalize(testCase.input);
      expect(tsOutput, `Failed for case: ${key}`).toBe(testCase.output);
    }
  });

  it('preserves the original PHP line content and order with extra row metadata', () => {
    for (const [index, testCase] of golden.assembler.entries()) {
      const tsOutput = ReadingLineAssembler.buildLines(testCase.input as any).map(({ rowId: _rowId, ...line }) => line);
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

  it('matches LiturgyConfigService outputs exactly against old PHP implementation', () => {
    for (const tc of golden.liturgy_configs) {
      const tsConfig = liturgyConfigService.getConfig(tc.season, tc.dayName);
      expect(tsConfig, `Mismatch for ${tc.season} on ${tc.dayName}`).toEqual(tc.config);
    }
  });

  it('matches PresentationSearchService query results count and structure against PHP', () => {
    for (const queryCase of golden.search_queries) {
      const results = contentSearchService.search(
        queryCase.query,
        queryCase.type as any,
        fileProvider,
        queryCase.limit
      );
      expect(results.length, `Count mismatch for query "${queryCase.query}"`).toBe(queryCase.results.length);
      for (let i = 0; i < results.length; i++) {
        expect(results[i].source).toBe(queryCase.results[i].source);
        expect(results[i].file).toBe(queryCase.results[i].file);
        expect(results[i].label).toBe(queryCase.results[i].label);
      }
    }
  });
});
