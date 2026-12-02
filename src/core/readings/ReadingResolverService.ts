export type LectionaryRouteKind =
  | 'day'
  | 'sunday'
  | 'great_lent'
  | 'pentecost'
  | 'holy_week'
  | 'jonah_fast'
  | 'special29';

export interface LectionaryRoute {
  kind: LectionaryRouteKind;
  /** Encoded key used in URLs and content files, e.g. "day-4-15", "sunday-4-2", "gl-7-0", "pent-0-0", "hw-good_friday", "jonah-2". */
  routeKey: string;
  copticMonth?: number;
  copticDay?: number;
  sundayOrdinal?: number;
  week?: number;
  /** 0 = Sunday ... 6 = Saturday */
  dow?: number;
  holyWeekKey?: string;
  jonahDay?: number;
}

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
  /** Which lectionary content file this date resolves to. */
  lectionaryRoute: LectionaryRoute;
  sections: Array<{
    id: number | string;
    code: string;
    name_ar: string;
    reading_count: number;
  }>;
}

/**
 * Resolves the liturgical reading day for a given Gregorian date,
 * including routing to the lectionary content files:
 *   days/<copticMonth>/<copticDay>.json            (annual weekdays)
 *   sundays/<copticMonth>/<ordinal>.json           (Sundays; the 5th-Sunday
 *                                                 fallback is handled by the loader)
 *   great_lent/week-<1..7|99>/day-<0..6>.json      (Great Lent; 99 = prep weekend)
 *   pentecost/week-<0..7>/day-<0..6>.json          (the 50 days from Easter)
 *   holy_week/<monday..holy_saturday>.json
 *   jonah_fast/day-<1..3>.json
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

  private static readonly SUNDAY_DAY_ROUTES: ReadonlySet<string> = new Set([
    '1-1', '1-17', '1-18', '1-19',
    '3-29', '3-30',
    '4-30',
    '5-6', '5-10', '5-11', '5-13',
    '6-8',
    '7-10', '7-29',
    '9-24',
    '10-29', '10-30',
    '11-5',
    '12-13', '12-16',
  ]);

  private static readonly HOLY_WEEK_KEYS: Record<number, string> = {
    6: 'monday',
    5: 'tuesday',
    4: 'wednesday',
    3: 'thursday',
    2: 'good_friday',
    1: 'holy_saturday',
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
    const lectionaryRoute = this.resolveRoute(targetDate, season, copticDay, copticMonth);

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
      lectionaryRoute,
      sections: [],
    };
  }

  /**
   * Computes which lectionary content file serves this date.
   */
  public resolveRoute(date: Date, season: string, copticDay: number, copticMonth: number): LectionaryRoute {
    const dow = date.getDay(); // 0 = Sunday
    const year = date.getFullYear();
    const easter = this.calculateEaster(year);
    const msPerDay = 1000 * 60 * 60 * 24;
    const targetTime = new Date(year, date.getMonth(), date.getDate()).getTime();
    const easterTime = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate()).getTime();
    const diffDays = Math.round((targetTime - easterTime) / msPerDay);

    if (season === 'pentecost' && diffDays >= 0 && diffDays <= 49) {
      const week = Math.floor(diffDays / 7);
      const pdow = diffDays % 7; // 0 = Easter Sunday
      return { kind: 'pentecost', routeKey: `pent-${week}-${pdow}`, week, dow: pdow, copticMonth, copticDay };
    }

    if (season === 'holy_week') {
      const bde = -diffDays; // 1..6
      const key = ReadingResolverService.HOLY_WEEK_KEYS[bde] ?? 'monday';
      return { kind: 'holy_week', routeKey: `hw-${key}`, holyWeekKey: key, copticMonth, copticDay };
    }

    if (season === 'great_lent') {
      const bde = -diffDays; // 7..55 per determineSeason
      // Preparation weekend (Sat/Sun before the first Monday of Lent)
      if (bde === 57) return { kind: 'great_lent', routeKey: 'gl-99-6', week: 99, dow: 6, copticMonth, copticDay };
      if (bde === 56) return { kind: 'great_lent', routeKey: 'gl-99-0', week: 99, dow: 0, copticMonth, copticDay };
      if (dow === 0) {
        // Sundays: week 1 Sunday is 49 days before Easter, Palm Sunday 7 days before.
        const week = Math.floor((49 - bde) / 7) + 1;
        return { kind: 'great_lent', routeKey: `gl-${week}-0`, week, dow: 0, copticMonth, copticDay };
      }
      // Weekdays: the first Monday of Lent is 55 days before Easter.
      const daysSinceLentMonday = 55 - bde;
      const week = Math.floor(daysSinceLentMonday / 7) + 1;
      return { kind: 'great_lent', routeKey: `gl-${week}-${dow}`, week, dow, copticMonth, copticDay };
    }

    if (season === 'jonah_fast') {
      // 3 days, Mon-Wed, two weeks before the first Monday of Lent (67-69 days before Easter).
      const bde = -diffDays;
      const jonahDay = 69 - bde + 1; // bde 69 -> 1, 67 -> 3
      return { kind: 'jonah_fast', routeKey: `jonah-${jonahDay}`, jonahDay, copticMonth, copticDay };
    }

    // Annual and the other fasts: Sunday vs weekday of the Coptic month.
    if (dow === 0) {
      // 1) The source API keys Christmas to the GREGORIAN Jan 7 (in the year after a
      //    Coptic leap year that is 28 Kiahk). The Christmas readings live in the
      //    29-Kiahk day file.
      if (date.getMonth() === 0 && date.getDate() === 7) {
        return { kind: 'day', routeKey: 'day-4-29', copticMonth: 4, copticDay: 29 };
      }
      // 2) Dates whose annual day-file already holds what the source serves on a
      //    Sunday: fixed feasts (Nayrouz, Cross x3, Theophany+paramoun, Cana,
      //    TempleEntrance 8 Amshir, Cross 10 Baramhat, Annunciation, Egypt Entrance,
      //    Apostles, Transfiguration, St Mary) and the 29th/30th of Hatur, Kiahk (30th)
      //    and Baona, which the live API serves with the annual-date readings
      //    (verified against api.katameros.app).
      if (ReadingResolverService.SUNDAY_DAY_ROUTES.has(`${copticMonth}-${copticDay}`)) {
        return { kind: 'day', routeKey: `day-${copticMonth}-${copticDay}`, copticMonth, copticDay };
      }
      // 3) 29th-of-month on a Sunday (months 1, 2, 9, 11, 12 reach here): the source
      //    serves a fixed Annunciation set (verified live for Tout, Babah, Bashans,
      //    Abib, Misra). Tuba/Amshir are excluded by the source rule; months 3, 4, 7,
      //    10 are handled above; Baramouda is always inside the Pentecost season.
      if (copticDay === 29 && copticMonth !== 5 && copticMonth !== 6) {
        return { kind: 'special29', routeKey: 'm29', copticMonth, copticDay };
      }
      // 4) Ordinary Sunday; a 5th Sunday only reaches here on the 30th of months
      //    1, 2, 5, 9, 11, 12, all of which have verified 5th-Sunday files.
      //    (Amshir/Baramhat/Baramouda 5th Sundays are always inside the Lent /
      //    preparation / Pentecost seasons, so they never reach this branch.)
      const nth = Math.floor((copticDay - 1) / 7) + 1;
      return { kind: 'sunday', routeKey: `sunday-${copticMonth}-${nth}`, copticMonth, copticDay, sundayOrdinal: nth };
    }

    return { kind: 'day', routeKey: `day-${copticMonth}-${copticDay}`, copticMonth, copticDay };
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

      // Great lent: 55 days before Easter (including holy week), plus the preparation weekend (7 to 57)
      if (daysBeforeEaster >= 7 && daysBeforeEaster <= 57) {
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
