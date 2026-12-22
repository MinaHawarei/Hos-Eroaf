import type { SegmentDestination } from './types';

/** The day a hand-off carries from one service to the next. */
export interface ServiceDay {
  season: string;
  dayName: string;
  dayKey: string;
  month?: number;
  day?: number;
}

/** The query string that identifies the day, so the next service opens on the same day. */
export function dayQuery(day: ServiceDay): URLSearchParams {
  const params = new URLSearchParams();
  params.set('season', day.season || 'annual');
  if (day.month) params.set('month', String(day.month));
  if (day.day) params.set('day', String(day.day));
  if (day.dayName) params.set('dayName', day.dayName);
  return params;
}

/** The liturgy keeps the day's key so its readings stay the day's readings. */
function liturgyDayKey(day: ServiceDay): string {
  return day.dayKey && day.dayKey !== '0' ? day.dayKey : `day-${day.month}-${day.day}`;
}

/** The URL a hand-off opens. */
export function routeFor(destination: SegmentDestination, day: ServiceDay): string {
  const params = dayQuery(day);
  switch (destination.service) {
    case 'agpeya':
      params.set('hour', destination.hour);
      params.set('from', 'mass');
      return `/presentation/agpeya?${params.toString()}`;
    case 'liturgy':
      params.set('dayKey', liturgyDayKey(day));
      if (destination.start === 'mass') params.set('start', 'mass');
      return `/presentation/liturgy?${params.toString()}`;
    case 'incense':
      params.set('kind', destination.kind);
      return `/presentation/incense?${params.toString()}`;
  }
}
