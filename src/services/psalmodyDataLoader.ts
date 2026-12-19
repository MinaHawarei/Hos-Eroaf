import { ReadingLineAssembler } from '@/core/presentation/ReadingLineAssembler';
import { CopticDateService } from '@/core/calendar/CopticDateService';
import { LiturgySection } from '@/types';
import type { PresentationData } from '@/services/presentationDataLoader';
import { getPsalmody as webGetPsalmody } from '@/services/webContentSource';

/** ترتيب أيام التسبحة كما في فهرس المحتوى: 0 = الأحد … 6 = السبت. */
export const PSALMODY_DAY_LABELS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export interface PsalmodyRequest {
  rite: 'annual' | 'kiahk';
  day: number;
  /** الشهر القبطي 1..13 لاختيار دفنار اليوم */
  month?: number;
  /** يوم الشهر القبطي 1..30 */
  dayOfMonth?: number;
  includeOccasions?: boolean;
}

/**
 * التسبحة ليوم واحد: عشية، نصف الليل، تسبحة اليوم (وبها موضع الدفنار)،
 * دفنار اليوم القبطي، ثم ذكصولوجية باكر.
 *
 * النصوص تأتي من ملفات resources/content/psalmody كما هي، وكل ملف يحمل في
 * مصدره اسم العرض الأصلي ومدى الشرائح الذي نُقل منها.
 */
export async function loadPsalmodyPresentation(request: PsalmodyRequest): Promise<PresentationData> {
  const rite: 'annual' | 'kiahk' = request.rite === 'kiahk' ? 'kiahk' : 'annual';
  const day = Number.isInteger(request.day) && request.day >= 0 && request.day <= 6 ? request.day : 0;
  const riteLabel = rite === 'kiahk' ? 'تسبحة شهر كيهك' : 'التسبحة السنوية';
  const dayLabel = PSALMODY_DAY_LABELS[day];
  const monthLabel = request.month ? CopticDateService.MONTHS_AR[request.month] ?? '' : '';

  const selection = {
    rite,
    day,
    month: request.month,
    dayOfMonth: request.dayOfMonth,
    includeOccasions: request.includeOccasions === true,
  };

  let psalmodyData: Record<string, unknown> | null = null;
  if (typeof window !== 'undefined' && window.electronAPI?.content?.getPsalmody) {
    psalmodyData = await window.electronAPI.content.getPsalmody(selection);
  } else {
    // Browser: the same psalmody JSON files, served as static assets.
    psalmodyData = await webGetPsalmody(selection);
  }

  const seasonLabel = monthLabel ? `${dayLabel} — دفنار ${monthLabel}` : dayLabel;

  if (!psalmodyData) {
    return {
      dayKey: `psalmody-${rite}-${day}`,
      copticDate: riteLabel,
      seasonLabel,
      sections: [],
      slides: [],
      defaultBaseFontSize: 28,
    };
  }

  const sections: LiturgySection[] = [];
  const slides: any[] = [];

  for (const [key, sectionData] of Object.entries(psalmodyData as Record<string, any>)) {
    const items = Array.isArray(sectionData?.content) ? sectionData.content : [];
    const sectionTitle: string = sectionData?.title ?? '';
    let lines: any[] = [];

    for (const [partIndex, readingPart] of items.entries()) {
      lines = lines.concat(ReadingLineAssembler.buildLines(readingPart, String(partIndex)));
    }

    const hasCoptic = ReadingLineAssembler.readingHasCoptic(lines);

    sections.push({
      id: key,
      code: key,
      name_ar: sectionTitle,
      has_alternatives: false,
      readings: [
        {
          id: 1,
          title_ar: sectionTitle,
          intonation: sectionData?.intonation ?? null,
          conclusion: sectionData?.conclusion ?? null,
          has_coptic: hasCoptic,
          lines,
          style: sectionData?.style ?? 1,
        },
      ],
    } as LiturgySection);

    if (lines.length > 0) {
      slides.push({
        id: `slide-${key}`,
        day_key: `psalmody-${rite}-${day}`,
        section_code: key,
        section_name: sectionTitle,
        title: sectionTitle,
        intonation: sectionData?.intonation ?? null,
        conclusion: sectionData?.conclusion ?? null,
        lines,
        has_coptic: hasCoptic,
      });
    }
  }

  return {
    dayKey: `psalmody-${rite}-${day}`,
    copticDate: riteLabel,
    seasonLabel,
    sections,
    slides,
    defaultBaseFontSize: 28,
  };
}
