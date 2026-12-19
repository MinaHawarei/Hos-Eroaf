import { describe, expect, it } from 'vitest';
import { ReadingResolverService } from '../core/readings/ReadingResolverService';

const resolver = new ReadingResolverService();
const easter2024 = resolver.calculateEaster(2024);
const dayOffset = (offset: number) => {
  const date = new Date(easter2024);
  date.setDate(date.getDate() + offset);
  return date;
};
const seasonAtOffset = (offset: number) => resolver.determineSeason(dayOffset(offset), 1, 1);

describe('legacy catalog: seasonal day branches', () => {
  it('EasterDayUsesPentecostBranch', () => {
    expect(seasonAtOffset(0)).toBe('pentecost');
  });

  it('PentecostIncludesDay49AndExcludesDay50', () => {
    expect(seasonAtOffset(49)).toBe('pentecost');
    expect(seasonAtOffset(50)).toBe('apostles_fast');
  });

  it('ApostlesFastEndsOnJuly12', () => {
    expect(seasonAtOffset(68)).toBe('apostles_fast');
    expect(seasonAtOffset(69)).toBe('annual');
  });

  it('HolyWeekCoversSixDaysBeforeEaster', () => {
    expect(seasonAtOffset(-1)).toBe('holy_week');
    expect(seasonAtOffset(-6)).toBe('holy_week');
    expect(seasonAtOffset(-7)).toBe('great_lent');
  });

  it('GreatLentCoversOffsetsSevenThroughFiftySeven', () => {
    // determineSeason keeps the preparation weekend (56 and 57 days before Easter)
    // inside great_lent; resolveRoute serves it as gl-99-0 / gl-99-6.
    expect(seasonAtOffset(-7)).toBe('great_lent');
    expect(seasonAtOffset(-55)).toBe('great_lent');
    expect(seasonAtOffset(-56)).toBe('great_lent');
    expect(seasonAtOffset(-57)).toBe('great_lent');
    expect(seasonAtOffset(-58)).toBe('annual');
  });

  it('JonahFastCoversOffsetsSixtySevenThroughSixtyNine', () => {
    expect(seasonAtOffset(-67)).toBe('jonah_fast');
    expect(seasonAtOffset(-69)).toBe('jonah_fast');
    expect(seasonAtOffset(-70)).toBe('annual');
  });

  it('NativityFastAndFeastUseFixedGregorianBoundaries', () => {
    expect(resolver.determineSeason(new Date(2024, 10, 24), 1, 1)).toBe('annual');
    expect(resolver.determineSeason(new Date(2024, 10, 25), 1, 1)).toBe('nativity_fast');
    expect(resolver.determineSeason(new Date(2024, 11, 31), 1, 1)).toBe('nativity_fast');
    expect(resolver.determineSeason(new Date(2025, 0, 6), 1, 1)).toBe('nativity_fast');
    expect(resolver.determineSeason(new Date(2025, 0, 7), 1, 1)).toBe('advent');
  });

  it('EasterLabelBranchIsUnreachableBecauseEasterStartsPentecost', () => {
    expect(ReadingResolverService.SEASON_LABELS.easter).toBe('عيد القيامة');
    expect(seasonAtOffset(0)).not.toBe('easter');
  });
});

describe('legacy catalog: Katameros dayKey rules', () => {
  it('OrdinaryMonthsUseThreeDigitDayIndex', () => {
    expect(resolver.getCopticDayIndex(1, 1)).toBe(1);
    expect(resolver.getCopticDayIndex(30, 12)).toBe(360);
  });

  it('NasieStartsAtDay361', () => {
    expect(resolver.getCopticDayIndex(1, 13)).toBe(361);
    expect(resolver.getCopticDayIndex(6, 13)).toBe(366);
  });
});

describe('legacy catalog: PHP integer division semantics', () => {
  it('JdnBeforeCopticEpochUsesTruncationTowardZero', () => {
    expect(resolver.gregorianToCoptic(new Date(284, 7, 28))).toEqual([0, 1, 1]);
  });
});
