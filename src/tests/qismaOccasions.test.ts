import { describe, it, expect } from 'vitest';
import { qismaFor, qismaIntroFor, qismaOccasion, UNMAPPED_QISMA, QISMA_OPTIONS } from '@/core/liturgy/qismaOptions';

const files = (season: string, dayKey?: string) => qismaFor(season, dayKey).map(option => option.file);

describe('qisma occasion', () => {
  it('reads the occasion from season and route key', () => {
    expect(qismaOccasion('annual', 'day-4-15')).toBe('annual');
    expect(qismaOccasion('annual', 'day-4-29')).toBe('christmas');
    expect(qismaOccasion('advent', 'day-4-29')).toBe('christmas');
    expect(qismaOccasion('annual', 'day-5-11')).toBe('epiphany');
    expect(qismaOccasion('great_lent', 'gl-3-1')).toBe('great_lent');
    expect(qismaOccasion('great_lent', 'gl-7-0')).toBe('palm_sunday');
    expect(qismaOccasion('holy_week', 'hw-thursday')).toBe('holy_thursday');
    expect(qismaOccasion('holy_week', 'hw-holy_saturday')).toBe('holy_saturday');
    expect(qismaOccasion('pentecost', 'pent-0-0')).toBe('easter');
    expect(qismaOccasion('pentecost', 'pent-2-3')).toBe('pentecost');
    expect(qismaOccasion('apostles_fast', 'day-5-10')).toBe('apostles_fast');
    expect(qismaOccasion('nativity_fast', 'day-3-5')).toBe('nativity_fast');
  });
});

describe('the day offers its own fraction first', () => {
  it('Epiphany', () => {
    expect(files('annual', 'day-5-11')[0]).toBe('قسمة للآب في عيد الغطاس');
  });
  it('Christmas', () => {
    expect(files('advent', 'day-4-29')[0]).toBe('قسمة للآب في صوم الميلاد وعيد الميلاد');
  });
  it('Palm Sunday', () => {
    expect(files('great_lent', 'gl-7-0')[0]).toBe('قسمة للآب في أحد الشعانين');
  });
  it('Easter', () => {
    expect(files('pentecost', 'pent-0-0')[0]).toBe('قسمة القيامة');
  });
  it('Pentecost', () => {
    expect(files('pentecost', 'pent-2-0')[0]).toBe('قسمة الخماسين');
  });
  it("Apostles' fast", () => {
    expect(files('apostles_fast', 'day-5-10')[0]).toBe('قسمة للإبن في صوم الرسل');
  });
  it("Nativity fast", () => {
    expect(files('nativity_fast', 'day-3-5')[0]).toBe('قسمة للآب في صوم الميلاد وعيد الميلاد');
  });
  it('Holy Saturday', () => {
    expect(files('holy_week', 'hw-holy_saturday')[0]).toBe('قسمة للإبن في سبت الفرح');
  });
  it('ordinary day leads with the annual prayer', () => {
    expect(files('annual', 'day-4-15')[0]).toBe('قسمة للآب سنوي 1');
    // St-Takla index 01: «القسمة الوجيزه للآب تقال سنويا» — an ordinary-day option
    expect(files('annual', 'day-4-15')).toContain('قسمة القسمة الوجيزة');
  });
});

describe('Holy Thursday', () => {
  it("offers the deck's one fraction and the Gregorian introduction", () => {
    expect(files('holy_week', 'hw-thursday')).toEqual(['قسمة ذبح اسحق']);
    expect(qismaIntroFor('holy_week', 'hw-thursday').map(o => o.file))
      .toEqual(['مقدمة القسمة غريغوري', 'مقدمة القسمة باسيلي']);
  });
  it('every other day opens on Basil’s introduction, Gregory beside it', () => {
    expect(qismaIntroFor('annual').map(o => o.file))
      .toEqual(['مقدمة القسمة باسيلي', 'مقدمة القسمة غريغوري']);
    expect(qismaIntroFor('great_lent', 'gl-7-0').map(o => o.file))
      .toEqual(['مقدمة القسمة باسيلي', 'مقدمة القسمة غريغوري']);
  });
});

describe('what is never offered', () => {
  it('offers the prayers with no stated occasion on ordinary days (Mina: fall back to the annual set)', () => {
    const unmapped = UNMAPPED_QISMA.map(option => option.file);
    expect(unmapped).toEqual([]);
    const annual = files('annual', 'day-4-15');
    expect(annual).toContain('قسمة القسمة الطويلة');
    expect(annual).toContain('قسمة القسمة السريانية');
    expect(annual).toContain('قسمة للقديس كيرلس');
    const days: Array<[string, string]> = [
      ['annual', 'day-4-15'], ['annual', 'day-5-11'], ['advent', 'day-4-29'],
      ['great_lent', 'gl-7-0'], ['great_lent', 'gl-2-1'], ['holy_week', 'hw-thursday'],
      ['holy_week', 'hw-holy_saturday'], ['pentecost', 'pent-0-0'], ['pentecost', 'pent-3-2'],
      ['apostles_fast', 'day-5-10'], ['nativity_fast', 'day-3-5'], ['jonah_fast', 'jonah-2'],
    ];
    for (const [season, dayKey] of days) {
      for (const file of unmapped) {
        expect(files(season, dayKey)).not.toContain(file);
      }
    }
  });

  it('offers every entry across the year, the unmapped ones included', () => {
    const offered = new Set<string>();
    const days: Array<[string, string]> = [
      ['annual', 'day-4-15'], ['annual', 'day-5-11'], ['advent', 'day-4-29'],
      ['great_lent', 'gl-7-0'], ['great_lent', 'gl-2-1'], ['holy_week', 'hw-thursday'],
      ['holy_week', 'hw-holy_saturday'], ['pentecost', 'pent-0-0'], ['pentecost', 'pent-3-2'],
      ['apostles_fast', 'day-5-10'], ['nativity_fast', 'day-3-5'], ['jonah_fast', 'jonah-2'],
    ];
    for (const [season, dayKey] of days) files(season, dayKey).forEach(f => offered.add(f));
    expect(offered.size).toBe(QISMA_OPTIONS.length);
  });
});
