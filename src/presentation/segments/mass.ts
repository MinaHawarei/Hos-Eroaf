import { hoursBeforeMassId, isMassStartSection, isPreparationSection } from '@/core/liturgy/massSegments';
import { indexOfSegmentStart } from './resolveActions';
import type { ServiceDay } from './routes';
import type { Segment } from './types';

/**
 * The mass and the hours around it, as segments.
 *
 * The mass opens with لحن البركة, which hands off to the hours of the day; the
 * hours close by handing the mass back at مجداً وإكراماً, where the mass of the
 * word begins. The same three segments serve every season: only the hours the
 * day calls for change, and that rule lives in massSegments.
 */
export function massSegments(day: Pick<ServiceDay, 'season' | 'dayName'>): Segment[] {
  return [
    {
      id: 'mass-preparation',
      service: 'liturgy',
      startsAt: slide => isPreparationSection(slide.section_name),
      endsAt: slide => isPreparationSection(slide.section_name),
      startAction: {
        id: 'back-to-matins',
        label: 'ارجع لباكر',
        hint: 'ارجع لرفع بخور باكر',
        tone: 'quiet',
        destination: { service: 'incense', kind: 'matins' },
      },
      endAction: {
        id: 'open-hours',
        label: 'صلوات السواعي',
        hint: 'الانتقال إلى صلوات السواعي لهذا اليوم',
        tone: 'primary',
        destination: { service: 'agpeya', hour: hoursBeforeMassId(day.season, day.dayName) },
      },
    },
    {
      id: 'hours-before-mass',
      service: 'agpeya',
      endsAt: () => true,
      endAction: {
        id: 'resume-mass',
        label: 'قداس الكلمة',
        hint: 'يبدأ القداس من «مجداً وإكراماً»',
        tone: 'gold',
        destination: { service: 'liturgy', start: 'mass' },
      },
    },
    {
      id: 'mass-of-the-word',
      service: 'liturgy',
      startsAt: slide => isMassStartSection(slide.section_name),
    },
  ];
}

/** The segment the mass resumes at when it comes back from the hours. */
export const MASS_RESUME_SEGMENT = 'mass-of-the-word';

/** The incense service hands off to the mass when it finishes. */
export function incenseSegments(): Segment[] {
  return [
    {
      id: 'incense',
      service: 'incense',
      endsAt: () => true,
      endAction: {
        id: 'continue-to-liturgy',
        label: 'كمّل للقداس',
        hint: 'كمّل للقداس من أوله',
        tone: 'primary',
        destination: { service: 'liturgy', start: 'begin' },
      },
    },
  ];
}

/** Every segment the app knows about, for the day in hand. */
export function segmentsFor(day: Pick<ServiceDay, 'season' | 'dayName'>): Segment[] {
  return [...massSegments(day), ...incenseSegments()];
}

/** The slide the mass resumes at when it comes back from the hours. */
export function massResumeIndex(
  deck: Array<{ section_name?: string }>,
  day: Pick<ServiceDay, 'season' | 'dayName'>
): number {
  return indexOfSegmentStart(massSegments(day), deck, MASS_RESUME_SEGMENT);
}
