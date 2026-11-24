export interface ReadingDayDTO {
  dateKey: string;
  copticDay: number;
  copticMonth: number;
  copticMonthName: string;
  copticYear: number;
  copticFormatted: string;
  copticDayIndex: number;
  season: string;
  seasonLabel: string;
  sections: Array<{
    id: number | string;
    code: string;
    name_ar: string;
    reading_count: number;
  }>;
}

/**
 * Resolves the liturgical reading day for a given Gregorian date.
 * TODO: Katameros date/feast logic to be replaced later with comprehensive church lectionary calendar system.
 */
export class ReadingResolverService {
  public static readonly COPTIC_MONTHS: Record<number, string> = {
    1: 'توت',
    2: 'بابه',
    3: 'هاتور',
    4: 'كيهك',
    5: 'طوبة',
    6: 'أمشير',
    7: 'برمهات',
    8: 'برمودة',
    9: 'بشنس',
    10: 'بؤونة',
    11: 'أبيب',
    12: 'مسرى',
    13: 'نسيء',
  };

  public static readonly SEASON_LABELS: Record<string, string> = {
    annual: 'السنوي',
    great_lent: 'الصوم الكبير',
    holy_week: 'أسبوع الآلام',
    easter: 'عيد القيامة',
    pentecost: 'الخماسين المقدسة',
    jonah_fast: 'صوم يونان',
    apostles_fast: 'صوم الرسل',
    nativity_fast: 'صوم الميلاد',
    advent: 'عيدالميلاد',
  };

  /**
   * Resolves calendar data for a given date.
   */
  public resolveForDate(date: Date): ReadingDayDTO {
    // Clone date at start of day
    const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    const [copticDay, copticMonth, copticYear] = this.gregorianToCoptic(targetDate);
    const copticDayIndex = this.getCopticDayIndex(copticDay, copticMonth);
    const season = this.determineSeason(targetDate, copticDay, copticMonth);

    const yearStr = targetDate.getFullYear();
    const monthStr = String(targetDate.getMonth() + 1).padStart(2, '0');
    const dayStr = String(targetDate.getDate()).padStart(2, '0');
    const dateKey = `${yearStr}-${monthStr}-${dayStr}`;

    const monthName = ReadingResolverService.COPTIC_MONTHS[copticMonth] ?? '';

    return {
      dateKey,
      copticDay,
      copticMonth,
      copticMonthName: monthName,
      copticYear,
      copticFormatted: `${copticDay} ${monthName} ${copticYear} ش`,
      copticDayIndex,
      season,
      seasonLabel: ReadingResolverService.SEASON_LABELS[season] ?? 'السنوي',
      sections: [],
    };
  }

  public getCopticDayIndex(day: number, month: number): number {
    let daysBeforeMonth = (month - 1) * 30;
    if (month > 12) {
      daysBeforeMonth = 360;
    }
    return daysBeforeMonth + day;
  }

  public gregorianToCoptic(date: Date): [number, number, number] {
    const jdn = this.gregorianToJDN(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const copticEpochJDN = 1825030;
    const daysSinceEpoch = jdn - copticEpochJDN;

    // Match PHP intdiv: truncation toward zero matters for pre-epoch dates.
    const cycles = Math.trunc(daysSinceEpoch / 1461);
    const remainingDays = daysSinceEpoch % 1461;

    let yearInCycle: number;
    let dayOfYear: number;

    if (remainingDays < 365) {
      yearInCycle = 0;
      dayOfYear = remainingDays;
    } else if (remainingDays < 730) {
      yearInCycle = 1;
      dayOfYear = remainingDays - 365;
    } else if (remainingDays < 1095) {
      yearInCycle = 2;
      dayOfYear = remainingDays - 730;
    } else {
      yearInCycle = 3;
      dayOfYear = remainingDays - 1095;
    }

    const copticYear = cycles * 4 + yearInCycle + 1;
    let copticMonth: number;
    let copticDay: number;

    if (dayOfYear < 360) {
      copticMonth = Math.trunc(dayOfYear / 30) + 1;
      copticDay = (dayOfYear % 30) + 1;
    } else {
      copticMonth = 13;
      copticDay = dayOfYear - 360 + 1;
    }

    return [copticDay, copticMonth, copticYear];
  }

  private gregorianToJDN(year: number, month: number, day: number): number {
    const a = Math.floor((14 - month) / 12);
    const y = year + 4800 - a;
    const m = month + 12 * a - 3;

    return (
      day +
      Math.floor((153 * m + 2) / 5) +
      365 * y +
      Math.floor(y / 4) -
      Math.floor(y / 100) +
      Math.floor(y / 400) -
      32045
    );
  }

  public calculateEaster(year: number): Date {
    // Orthodox Easter calculation (Julian calendar converted to Gregorian)
    const a = year % 19;
    const b = year % 4;
    const c = year % 7;
    const ra = (19 * a + 15) % 30;
    const rb = (2 * b + 4 * c + 6 * ra + 6) % 7;

    const days = ra + rb;

    let month: number;
    let day: number;

    if (days > 9) {
      month = 4; // April
      day = days - 9;
    } else {
      month = 3; // March
      day = days + 22;
    }

    // Add 13 days to convert Julian to Gregorian for 20th/21st centuries
    const easter = new Date(year, month - 1, day);
    easter.setDate(easter.getDate() + 13);
    return easter;
  }

  public determineSeason(date: Date, _copticDay: number, _copticMonth: number): string {
    const year = date.getFullYear();
    const easter = this.calculateEaster(year);

    const msPerDay = 1000 * 60 * 60 * 24;
    const targetTime = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const easterTime = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate()).getTime();

    const diffDays = Math.round((targetTime - easterTime) / msPerDay);

    if (diffDays >= 0) {
      // Pentecost: 50 days starting Easter day (day 0 to day 49)
      if (diffDays >= 0 && diffDays <= 49) {
        return 'pentecost';
      }

      // Apostles fast: from day 50 after Easter until July 12
      const apostlesFastEnd = new Date(year, 6, 12).getTime(); // July 12
      if (diffDays >= 50 && targetTime <= apostlesFastEnd) {
        return 'apostles_fast';
      }
    } else {
      const daysBeforeEaster = Math.abs(diffDays);

      if (daysBeforeEaster === 0) {
        return 'easter';
      }

      // Holy week: last 6 days before Easter
      if (daysBeforeEaster >= 1 && daysBeforeEaster <= 6) {
        return 'holy_week';
      }

      // Great lent: 55 days before Easter (including holy week, so 7 to 55)
      if (daysBeforeEaster >= 7 && daysBeforeEaster <= 55) {
        return 'great_lent';
      }

      // Jonah's fast: 3 days, 2 weeks before Great Lent (67 to 69 days before Easter)
      if (daysBeforeEaster >= 67 && daysBeforeEaster <= 69) {
        return 'jonah_fast';
      }
    }

    const month1Indexed = date.getMonth() + 1;
    const day = date.getDate();

    // Nativity fast: Nov 25 to Jan 6
    if (month1Indexed === 11 && day >= 25) {
      return 'nativity_fast';
    }
    if (month1Indexed === 12) {
      return 'nativity_fast';
    }
    if (month1Indexed === 1 && day <= 6) {
      return 'nativity_fast';
    }

    // Nativity feast / Advent: Jan 7
    if (month1Indexed === 1 && day === 7) {
      return 'advent';
    }

    return 'annual';
  }
}
