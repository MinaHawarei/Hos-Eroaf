import { ReadingResolverService, LectionaryRoute } from '@/core/readings/ReadingResolverService';

const resolver = new ReadingResolverService();

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export interface DashboardData {
  copticDate: {
    day: number;
    month: string;
    year: number;
    formatted: string;
  };
  gregorianDate: string;
  gregorianDateISO: string;
  dayName: string;
  season: string;
  seasonLabel: string;
  /**
   * Lectionary route key ("day-4-15", "sunday-4-2", "gl-3-5", "pent-0-0",
   * "hw-good_friday", "jonah-2"). Used directly as the presentation dayKey.
   */
  dayKey: string;
  /** Numeric Coptic day-of-year index (kept for anything that still needs it). */
  copticDayIndex: number;
  lectionaryRoute: LectionaryRoute;
}

export function getDashboardDataForDate(dateParam?: string | null): DashboardData {
  let date = new Date();
  if (dateParam) {
    const [y, m, d] = dateParam.split('-').map(Number);
    if (y && m && d) {
      date = new Date(y, m - 1, d, date.getHours(), date.getMinutes(), date.getSeconds());
    }
  }

  const targetDate = new Date(date);
  if (targetDate.getHours() >= 18) {
    targetDate.setDate(targetDate.getDate() + 1);
  }

  const dayData = resolver.resolveForDate(targetDate);
  // Use targetDate (not date) so after 6 PM the displayed day name and date
  // match the readings of the liturgical day being shown.
  const dayName = ARABIC_DAYS[targetDate.getDay()];
  const monthName = ARABIC_MONTHS[targetDate.getMonth()];
  const gregorianDate = `${dayName} ${targetDate.getDate()} ${monthName} ${targetDate.getFullYear()}`;
  const gregorianDateISO = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`;

  return {
    copticDate: {
      day: dayData.copticDay,
      month: dayData.copticMonthName,
      year: dayData.copticYear,
      formatted: dayData.copticFormatted,
    },
    gregorianDate,
    gregorianDateISO,
    dayName,
    season: dayData.season,
    seasonLabel: dayData.seasonLabel,
    dayKey: dayData.lectionaryRoute.routeKey,
    copticDayIndex: dayData.copticDayIndex,
    lectionaryRoute: dayData.lectionaryRoute,
  };
}
