import type { LectionaryRoute } from './ReadingResolverService';

/**
 * The lectionary file a resolved route points at.
 *
 * The route is decided by date (ReadingResolverService); this turns it into the
 * one path under `resources/content/lectionary` that holds that day's readings.
 */
export function lectionaryPath(route: LectionaryRoute): string | null {
  switch (route.kind) {
    case 'day':
      return route.copticMonth && route.copticDay
        ? `days/${route.copticMonth}/${route.copticDay}.json`
        : null;
    case 'sunday':
      return route.copticMonth && route.sundayOrdinal
        ? `sundays/${route.copticMonth}/${route.sundayOrdinal}.json`
        : null;
    case 'great_lent':
      return route.week !== undefined && route.dow !== undefined
        ? `great_lent/week-${route.week}/day-${route.dow}.json`
        : null;
    case 'pentecost':
      return route.week !== undefined && route.dow !== undefined
        ? `pentecost/week-${route.week}/day-${route.dow}.json`
        : null;
    case 'holy_week':
      return route.holyWeekKey ? `holy_week/${route.holyWeekKey}.json` : null;
    case 'jonah_fast':
      return route.jonahDay !== undefined ? `jonah_fast/day-${route.jonahDay}.json` : null;
    case 'special29':
      return 'special/29_of_month.json';
    default:
      return null;
  }
}
