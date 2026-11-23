/**
 * Resolves the Katameros dayKey used to locate lectionary JSON files.
 *
 * TODO: Replace this function when the new Katameros date & feast calculation logic is implemented.
 *
 * @param copticDay Day of the Coptic month (1-30, or 1-6 for Nasie)
 * @param copticMonth Month of the Coptic year (1-13)
 * @param season Optional liturgical season name (e.g. 'annual', 'great_lent', 'holy_week', 'pentecost')
 * @param _gregorianDate Optional Gregorian Date reference
 * @returns 3-digit day key (e.g. '001', '189') or specialized seasonal key
 */
export function resolveDayKey(
  copticDay: number,
  copticMonth: number,
  season?: string,
  _gregorianDate?: Date
): string {
  if (season === 'holy_week') {
    return 'holy_week';
  }

  let daysBeforeMonth = (copticMonth - 1) * 30;
  if (copticMonth > 12) {
    daysBeforeMonth = 360;
  }
  const dayIndex = daysBeforeMonth + copticDay;
  return String(dayIndex).padStart(3, '0');
}
