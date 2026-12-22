/**
 * The two hand-offs that split the mass presentation into segments.
 *
 * The mass used to be one long flow. It now runs as three segments: the
 * preparation (لحن البركة), the hours of the day (صلوات السواعي), and the mass
 * itself from مجداً وإكراماً. This module owns the rule that decides which
 * hours belong to the day, and the label the mass resumes at.
 */

/** The agpeya hours the app ships for "before the mass", by the day's rite. */
export const HOURS_BEFORE_MASS = {
  /** Ordinary day: the third and the sixth. */
  ordinary: 'liturgy-3-6',
  /** Fasting day: the third, the sixth and the ninth. */
  fasting: 'liturgy-3-6-9',
  /** Great Lent: the third with vespers and compline. */
  greatLent: 'liturgy-3-compline',
} as const;

const FASTING_SEASONS = ['apostles_fast', 'nativity_fast', 'jonah_fast', 'great_lent'];
const FASTING_WEEKDAYS = ['الأربعاء', 'الجمعة'];

/**
 * Which hours are said before the mass on this day.
 * Ordinary: third and sixth. Fasting: third, sixth and ninth.
 * Great Lent: third with vespers and compline. Feasts: third and sixth.
 */
export function hoursBeforeMassId(season: string, dayName: string): string {
  if (season === 'great_lent') return HOURS_BEFORE_MASS.greatLent;
  const fasting = FASTING_SEASONS.includes(season) || FASTING_WEEKDAYS.includes(dayName);
  return fasting ? HOURS_BEFORE_MASS.fasting : HOURS_BEFORE_MASS.ordinary;
}

/** The section the mass resumes at, after the hours. */
export const MASS_START_SECTION = 'مجدا و اكراما';

/** Arabic without diacritics and without the hamza forms that only change spelling. */
function plainArabic(name: string | undefined): string {
  return (name ?? '')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064a')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True for the مجداً وإكراماً section, whatever its diacritics or hamza spelling. */
export function isMassStartSection(name: string | undefined): boolean {
  const plain = plainArabic(name);
  return plain.startsWith('مجدا') && plain.includes('اكراما');
}

/** True for the لحن البركة section that opens the mass. */
export function isPreparationSection(name: string | undefined): boolean {
  return plainArabic(name).includes(plainArabic('لحن البركة'));
}
