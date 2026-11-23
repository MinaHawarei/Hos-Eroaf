import { ReadingResolverService } from '@/core/readings/ReadingResolverService';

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
  dayKey: string;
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
  const dayName = ARABIC_DAYS[date.getDay()];
  const monthName = ARABIC_MONTHS[date.getMonth()];
  const gregorianDate = `${dayName} ${date.getDate()} ${monthName} ${date.getFullYear()}`;
  const gregorianDateISO = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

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
    dayKey: String(dayData.copticDayIndex),
  };
}
