import { CopticDateService } from '../calendar/CopticDateService';
import { RiteSequenceEvaluator, EvaluatorContext } from '../liturgy/RiteSequenceEvaluator';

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
  feastName?: string | null;
  unitIds?: string[];
  isDominicalFeast?: boolean;
  sections: Array<{
    id: number | string;
    code: string;
    name_ar: string;
    reading_count: number;
    unit_id?: string;
  }>;
}

export interface MovableFeastInfo {
  key: string;
  name_ar: string;
  date: Date;
  offsetFromEaster: number;
}

/**
 * Resolves liturgical reading days, feasts, and seasons driven by the
 * comprehensive Alexandrian Easter computus and navigation index.
 * Pure TypeScript (no React or Electron imports).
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
   * Fixed Dominical and Major Feasts (Month, Day) -> Name
   */
  public static readonly FIXED_FEASTS: Record<string, string> = {
    '01-01': 'عيد النيروز رأس السنة القبطية',
    '01-17': 'عيد الصليب المجيد (اليوم الأول)',
    '01-18': 'عيد الصليب المجيد (اليوم الثاني)',
    '01-19': 'عيد الصليب المجيد (اليوم الثالث)',
    '04-28': 'برمون عيد الميلاد المجيد',
    '04-29': 'عيد الميلاد المجيد',
    '05-06': 'عيد الختان المجيد',
    '05-10': 'برمون عيد الغطاس المجيد',
    '05-11': 'عيد الغطاس المجيد',
    '05-13': 'عيد عرس قانا الجليل',
    '06-08': 'عيد دخول السيد المسيح الهيكل',
    '07-10': 'تذكار ظهور الصليب المقدس',
    '07-29': 'عيد البشارة المجيد',
    '09-24': 'عيد دخول السيد المسيح أرض مصر',
    '12-13': 'عيد التجلي المجيد',
  };

  private static cache: Map<string, ReadingDayDTO> = new Map();

  /**
   * Resolves calendar data for a given Gregorian date.
   */
  public resolveForDate(date: Date): ReadingDayDTO {
    const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const yearStr = targetDate.getFullYear();
    const monthStr = String(targetDate.getMonth() + 1).padStart(2, '0');
    const dayStr = String(targetDate.getDate()).padStart(2, '0');
    const dateKey = `${yearStr}-${monthStr}-${dayStr}`;

    if (ReadingResolverService.cache.has(dateKey)) {
      return ReadingResolverService.cache.get(dateKey)!;
    }

    const [copticDay, copticMonth, copticYear] = this.gregorianToCoptic(targetDate);
    const copticDayIndex = this.getCopticDayIndex(copticDay, copticMonth);
    const season = this.determineSeason(targetDate, copticDay, copticMonth);

    const monthKey = `${String(copticMonth).padStart(2, '0')}-${String(copticDay).padStart(2, '0')}`;
    const fixedFeast = ReadingResolverService.FIXED_FEASTS[monthKey] ?? null;

    const movableInfo = this.checkMovableFeast(targetDate);
    const feastName = fixedFeast || (movableInfo ? movableInfo.name_ar : null);
    const isDominicalFeast = Boolean(fixedFeast || movableInfo);

    const monthName = ReadingResolverService.COPTIC_MONTHS[copticMonth] ?? '';

    const dto: ReadingDayDTO = {
      dateKey,
      copticDay,
      copticMonth,
      copticMonthName: monthName,
      copticYear,
      copticFormatted: `${copticDay} ${monthName} ${copticYear} ش`,
      copticDayIndex,
      season,
      seasonLabel: ReadingResolverService.SEASON_LABELS[season] ?? 'السنوي',
      feastName,
      isDominicalFeast,
      sections: [],
    };

    ReadingResolverService.cache.set(dateKey, dto);
    return dto;
  }

  public getCopticDayIndex(day: number, month: number): number {
    let daysBeforeMonth = (month - 1) * 30;
    if (month > 12) {
      daysBeforeMonth = 360;
    }
    return daysBeforeMonth + day;
  }

  public gregorianToCoptic(date: Date): [number, number, number] {
    const res = CopticDateService.gregorianToCoptic(date);
    return [res.day, res.month, res.year];
  }

  /**
   * Calculates Orthodox Alexandrian Easter using the Julian Computus
   * and converts to Gregorian (+13 days for 1900-2099).
   */
  public calculateEaster(year: number): Date {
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

  /**
   * Computes all movable feasts for a given calendar year relative to Alexandrian Easter.
   */
  public getMovableFeasts(year: number): MovableFeastInfo[] {
    const easter = this.calculateEaster(year);
    const msPerDay = 86400000;

    const makeOffsetDate = (offsetDays: number): Date => {
      const d = new Date(easter.getTime() + offsetDays * msPerDay);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    };

    return [
      { key: 'jonah_fast_start', name_ar: 'صوم يونان (اليوم الأول)', date: makeOffsetDate(-69), offsetFromEaster: -69 },
      { key: 'jonah_passover', name_ar: 'فصح يونان', date: makeOffsetDate(-66), offsetFromEaster: -66 },
      { key: 'lent_sunday_0', name_ar: 'أحد الرفاع', date: makeOffsetDate(-56), offsetFromEaster: -56 },
      { key: 'lent_day_1', name_ar: 'أول أيام الصوم الكبير', date: makeOffsetDate(-55), offsetFromEaster: -55 },
      { key: 'lazarus_saturday', name_ar: 'سبت لعازر', date: makeOffsetDate(-8), offsetFromEaster: -8 },
      { key: 'palm_sunday', name_ar: 'أحد الشعانين', date: makeOffsetDate(-7), offsetFromEaster: -7 },
      { key: 'covenant_thursday', name_ar: 'خميس العهد', date: makeOffsetDate(-3), offsetFromEaster: -3 },
      { key: 'good_friday', name_ar: 'الجمعة العظيمة', date: makeOffsetDate(-2), offsetFromEaster: -2 },
      { key: 'bright_saturday', name_ar: 'سبت الفرح (سبت النور)', date: makeOffsetDate(-1), offsetFromEaster: -1 },
      { key: 'easter_resurrection', name_ar: 'عيد القيامة المجيد', date: makeOffsetDate(0), offsetFromEaster: 0 },
      { key: 'thomas_sunday', name_ar: 'أحد توما', date: makeOffsetDate(7), offsetFromEaster: 7 },
      { key: 'ascension', name_ar: 'عيد الصعود المجيد', date: makeOffsetDate(39), offsetFromEaster: 39 },
      { key: 'pentecost', name_ar: 'عيد العنصرة (حلول الروح القدس)', date: makeOffsetDate(49), offsetFromEaster: 49 },
    ];
  }

  private checkMovableFeast(targetDate: Date): MovableFeastInfo | null {
    const feasts = this.getMovableFeasts(targetDate.getFullYear());
    const tYear = targetDate.getFullYear();
    const tMonth = targetDate.getMonth();
    const tDay = targetDate.getDate();

    for (const f of feasts) {
      if (f.date.getFullYear() === tYear && f.date.getMonth() === tMonth && f.date.getDate() === tDay) {
        return f;
      }
    }
    return null;
  }

  public determineSeason(date: Date, _copticDay: number, _copticMonth: number): string {
    const year = date.getFullYear();
    const easter = this.calculateEaster(year);

    const msPerDay = 1000 * 60 * 60 * 24;
    const targetTime = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const easterTime = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate()).getTime();

    const diffDays = Math.round((targetTime - easterTime) / msPerDay);

    if (diffDays >= 0) {
      if (diffDays >= 0 && diffDays <= 49) {
        return 'pentecost';
      }

      const apostlesFastEnd = new Date(year, 6, 12).getTime(); // July 12
      if (diffDays >= 50 && targetTime <= apostlesFastEnd) {
        return 'apostles_fast';
      }
    } else {
      const daysBeforeEaster = Math.abs(diffDays);

      if (daysBeforeEaster === 0) {
        return 'easter';
      }

      if (daysBeforeEaster >= 1 && daysBeforeEaster <= 6) {
        return 'holy_week';
      }

      if (daysBeforeEaster >= 7 && daysBeforeEaster <= 55) {
        return 'great_lent';
      }

      if (daysBeforeEaster >= 67 && daysBeforeEaster <= 69) {
        return 'jonah_fast';
      }
    }

    const month1Indexed = date.getMonth() + 1;
    const day = date.getDate();

    if (month1Indexed === 11 && day >= 25) {
      return 'nativity_fast';
    }
    if (month1Indexed === 12) {
      return 'nativity_fast';
    }
    if (month1Indexed === 1 && day <= 6) {
      return 'nativity_fast';
    }

    if (month1Indexed === 1 && day === 7) {
      return 'advent';
    }

    return 'annual';
  }

  /**
   * Manual browsing picker: resolves by Coptic date (month and day).
   */
  public resolveForCopticDate(copticMonth: number, copticDay: number, copticYear = 1742): ReadingDayDTO {
    const gregDate = CopticDateService.copticToGregorian(copticDay, copticMonth, copticYear);
    return this.resolveForDate(gregDate);
  }

  /**
   * Manual browsing picker: resolves for a specific Sunday of a Coptic month (1 to 4/5).
   */
  public resolveForSunday(copticMonth: number, sundayIndex: number, copticYear = 1742): ReadingDayDTO {
    // Find the Nth Sunday in that Coptic month
    let foundSundays = 0;
    const maxDays = (copticMonth === 13) ? (copticYear % 4 === 3 ? 6 : 5) : 30;

    for (let day = 1; day <= maxDays; day++) {
      const gDate = CopticDateService.copticToGregorian(day, copticMonth, copticYear);
      if (gDate.getDay() === 0) {
        foundSundays++;
        if (foundSundays === sundayIndex) {
          return this.resolveForDate(gDate);
        }
      }
    }
    // Fallback to first day
    return this.resolveForCopticDate(copticMonth, 1, copticYear);
  }

  /**
   * Resolves multi-candidate service choices for a given Gregorian date.
   * Never silently picks one when conflicts exist.
   */
  public getCandidateServices(date: Date): Array<{ id: string; label_ar: string; isPrimary: boolean; reason: string }> {
    const dto = this.resolveForDate(date);
    const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const dayName = dayNames[date.getDay()];
    const isSunday = date.getDay() === 0;
    const isFastingDay = (date.getDay() === 3 || date.getDay() === 5) || dto.season.includes('fast');

    const evalContext: EvaluatorContext = {
      date,
      dayName,
      copticDay: dto.copticDay,
      copticMonth: dto.copticMonth,
      season: dto.season,
      feastName: dto.feastName,
      isSunday,
      isFastingDay,
    };

    return RiteSequenceEvaluator.resolveServiceCandidates(evalContext);
  }
}
