/**
 * Service for handling Coptic calendar date conversions and formatting
 */
export class CopticDateService {
  /**
   * Coptic month names in Arabic
   */
  public static readonly MONTHS_AR: Record<number, string> = {
    1: 'توت',
    2: 'بابه',
    3: 'هاتور',
    4: 'كيهك',
    5: 'طوبه',
    6: 'أمشير',
    7: 'برمهات',
    8: 'برموده',
    9: 'بشنس',
    10: 'بؤونه',
    11: 'إبؤيب',
    12: 'مسرى',
    13: 'نسئ',
  };

  /**
   * Arabic number words for days (1-31)
   */
  public static readonly DAY_NUMBERS_AR: Record<number, string> = {
    1: 'الأول',
    2: 'الثاني',
    3: 'الثالث',
    4: 'الرابع',
    5: 'الخامس',
    6: 'السادس',
    7: 'السابع',
    8: 'الثامن',
    9: 'التاسع',
    10: 'العاشر',
    11: 'الحادي عشر',
    12: 'الثاني عشر',
    13: 'الثالث عشر',
    14: 'الرابع عشر',
    15: 'الخامس عشر',
    16: 'السادس عشر',
    17: 'السابع عشر',
    18: 'الثامن عشر',
    19: 'التاسع عشر',
    20: 'العشرون',
    21: 'الحادي والعشرون',
    22: 'الثاني والعشرون',
    23: 'الثالث والعشرون',
    24: 'الرابع والعشرون',
    25: 'الخامس والعشرون',
    26: 'السادس والعشرون',
    27: 'السابع والعشرون',
    28: 'الثامن والعشرون',
    29: 'التاسع والعشرون',
    30: 'الثلاثون',
    31: 'الحادي والثلاثون',
  };

  /**
   * Coptic month names in English (for reference)
   */
  public static readonly MONTHS_EN: Record<number, string> = {
    1: 'Tout',
    2: 'Baba',
    3: 'Hatur',
    4: 'Kiahk',
    5: 'Toba',
    6: 'Amshir',
    7: 'Baramhat',
    8: 'Baramouda',
    9: 'Bashans',
    10: 'Baouna',
    11: 'Abib',
    12: 'Misra',
    13: 'Nasi',
  };

  /**
   * Convert a Coptic date string or components to a formatted Arabic date
   */
  public format(date: string | { day: number; month: number; year?: number }, format: 'full' | 'day_month' | 'verbal' = 'day_month'): string {
    const parts = this.parseDate(date);
    if (!parts) {
      return String(date);
    }

    const { day, month, year } = parts;
    const monthName = this.getMonthName(month);

    if (format === 'verbal') {
      return this.formatVerbal(day, monthName);
    }

    if (format === 'full' && year !== undefined) {
      return `${day} ${monthName} ${year}`;
    }

    return `${day} ${monthName}`;
  }

  /**
   * Format date in verbal form: "اليوم الثلاثون من شهر بؤونة"
   */
  public formatVerbal(day: number, monthName: string): string {
    const dayWord = this.getDayWord(day);
    return `اليوم ${dayWord} من شهر ${monthName}`;
  }

  /**
   * Get the Arabic word for a day number
   */
  public getDayWord(day: number): string {
    return CopticDateService.DAY_NUMBERS_AR[day] ?? String(day);
  }

  /**
   * Get the Arabic name of a Coptic month
   */
  public getMonthName(month: number): string {
    return CopticDateService.MONTHS_AR[month] ?? String(month);
  }

  /**
   * Get the English name of a Coptic month
   */
  public getMonthNameEn(month: number): string {
    return CopticDateService.MONTHS_EN[month] ?? String(month);
  }

  /**
   * Parse a Coptic date from various formats
   */
  public parseDate(date: unknown): { day: number; month: number; year?: number } | null {
    if (!date) return null;

    if (typeof date === 'object' && date !== null) {
      const d = date as Record<string, unknown>;
      const day = Number(d.day ?? d[0] ?? 0);
      const month = Number(d.month ?? d[1] ?? 0);
      const year = d.year !== undefined ? Number(d.year) : undefined;

      if (day > 0 && month > 0) {
        return year !== undefined ? { day, month, year } : { day, month };
      }
      return null;
    }

    if (typeof date === 'string') {
      // Format: "2/1" or "2/1/1740"
      const slashMatch = date.match(/^(\d+)\/(\d+)(?:\/(\d+))?$/);
      if (slashMatch) {
        const day = parseInt(slashMatch[1], 10);
        const month = parseInt(slashMatch[2], 10);
        const year = slashMatch[3] ? parseInt(slashMatch[3], 10) : undefined;

        if (day > 0 && month > 0) {
          return year !== undefined ? { day, month, year } : { day, month };
        }
      }

      // Format: "1 Tout 1740" or "1 توت 1740"
      for (const [numStr, name] of Object.entries(CopticDateService.MONTHS_AR)) {
        const num = parseInt(numStr, 10);
        const regex = new RegExp(`^(\\d+)\\s+${name}(?:\\s+(\\d+))?$`, 'u');
        const match = date.match(regex);
        if (match) {
          const day = parseInt(match[1], 10);
          const year = match[2] ? parseInt(match[2], 10) : undefined;
          if (day > 0 && num > 0) {
            return year !== undefined ? { day, month: num, year } : { day, month: num };
          }
        }
      }
    }

    return null;
  }

  /**
   * Determine if a Coptic year is a leap year (Nasie has 6 days)
   * In Coptic calendar, a year is leap if (copticYear % 4 === 3)
   */
  public static isCopticLeapYear(copticYear: number): boolean {
    return copticYear % 4 === 3;
  }

  /**
   * Return number of days in the 13th month (Nasie): 6 in leap year, 5 otherwise
   */
  public static getNasieDays(copticYear: number): number {
    return CopticDateService.isCopticLeapYear(copticYear) ? 6 : 5;
  }

  /**
   * Convert Gregorian Date to Coptic { day, month, year }
   */
  public static gregorianToCoptic(date: Date): { day: number; month: number; year: number } {
    const jdn = CopticDateService.gregorianToJDN(
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate()
    );
    return CopticDateService.jdnToCoptic(jdn);
  }

  /**
   * Convert Coptic date to Gregorian Date
   */
  public static copticToGregorian(day: number, month: number, year: number): Date {
    const jdn = CopticDateService.copticToJDN(day, month, year);
    const { year: gYear, month: gMonth, day: gDay } = CopticDateService.jdnToGregorian(jdn);
    return new Date(gYear, gMonth - 1, gDay);
  }

  /**
   * Gregorian Y/M/D to Julian Day Number
   */
  public static gregorianToJDN(year: number, month: number, day: number): number {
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

  /**
   * JDN to Gregorian Y/M/D
   */
  public static jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
    const a = jdn + 32044;
    const b = Math.floor((4 * a + 3) / 146097);
    const c = a - Math.floor((146097 * b) / 4);
    const d = Math.floor((4 * c + 3) / 1461);
    const e = c - Math.floor((1461 * d) / 4);
    const m = Math.floor((5 * e + 2) / 153);
    const day = e - Math.floor((153 * m + 2) / 5) + 1;
    const month = m + 3 - 12 * Math.floor(m / 10);
    const year = 100 * b + d - 4800 + Math.floor(m / 10);
    return { year, month, day };
  }

  /**
   * Coptic Day/Month/Year to JDN
   */
  public static copticToJDN(day: number, month: number, year: number): number {
    return 1825029 + (year - 1) * 365 + Math.floor((year - 1) / 4) + (month - 1) * 30 + day;
  }

  /**
   * JDN to Coptic Day/Month/Year
   */
  public static jdnToCoptic(jdn: number): { day: number; month: number; year: number } {
    const copticEpochJDN = 1825030;
    const daysSinceEpoch = jdn - copticEpochJDN;

    const cycles = Math.floor(daysSinceEpoch / 1461);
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

    const year = cycles * 4 + yearInCycle + 1;
    let month: number;
    let day: number;

    if (dayOfYear < 360) {
      month = Math.floor(dayOfYear / 30) + 1;
      day = (dayOfYear % 30) + 1;
    } else {
      month = 13;
      day = dayOfYear - 360 + 1;
    }

    return { day, month, year };
  }

  /**
   * Format a Coptic date label for search results
   */
  public formatSearchLabel(date: unknown, format: 'short' | 'verbal' = 'verbal'): string {
    const parts = this.parseDate(date);
    if (!parts) {
      return String(date || '');
    }

    const { day, month } = parts;
    const monthName = this.getMonthName(month);

    if (format === 'short') {
      return `${day} ${monthName}`;
    }

    const dayWord = this.getDayWord(day);
    return `اليوم ${dayWord} من شهر ${monthName}`;
  }
}
