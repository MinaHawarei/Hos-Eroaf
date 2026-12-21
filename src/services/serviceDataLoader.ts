import { ReadingLineAssembler } from '@/core/presentation/ReadingLineAssembler';
import { LiturgySection } from '@/types';
import type { PresentationData } from '@/services/presentationDataLoader';
import {
  getAgpeya as webGetAgpeya,
  getAgpeyaIndex as webGetAgpeyaIndex,
  getIncense as webGetIncense,
  getIncenseIndex as webGetIncenseIndex,
} from '@/services/webContentSource';
import {
  AgpeyaIndex,
  IncenseIndex,
  ServiceConfigService,
  ServiceDayContext,
} from '@/core/services/ServiceConfigService';

const serviceConfigService = new ServiceConfigService();

const EMPTY_DATA: PresentationData = {
  dayKey: '',
  copticDate: '',
  seasonLabel: '',
  sections: [],
  slides: [],
  defaultBaseFontSize: 28,
};

function electronContent() {
  return typeof window !== 'undefined' ? window.electronAPI?.content : undefined;
}

export async function loadAgpeyaIndex(): Promise<AgpeyaIndex | null> {
  const content = electronContent();
  if (content?.getAgpeyaIndex) {
    return (await content.getAgpeyaIndex()) as AgpeyaIndex | null;
  }
  return webGetAgpeyaIndex();
}

export async function loadIncenseIndex(): Promise<IncenseIndex | null> {
  const content = electronContent();
  if (content?.getIncenseIndex) {
    return (await content.getIncenseIndex()) as IncenseIndex | null;
  }
  return webGetIncenseIndex();
}

function buildPresentation(units: Record<string, unknown> | null, dayKey: string, copticDate: string, seasonLabel: string): PresentationData {
  if (!units) return { ...EMPTY_DATA, dayKey, copticDate, seasonLabel };

  const sections: LiturgySection[] = [];
  const slides: any[] = [];

  for (const [key, sectionData] of Object.entries(units as Record<string, any>)) {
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
        day_key: dayKey,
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

  return { dayKey, copticDate, seasonLabel, sections, slides, defaultBaseFontSize: 28 };
}

/** ساعة واحدة من الأجبية، بوحداتها كما هي في العرض المصدر. */
export async function loadAgpeyaPresentation(hourId?: string): Promise<PresentationData> {
  const index = await loadAgpeyaIndex();
  const hour = serviceConfigService.agpeyaHour(index, hourId);
  const dayKey = `agpeya-${hour?.id ?? 'none'}`;
  if (!hour) {
    return { ...EMPTY_DATA, dayKey, copticDate: 'الأجبية', seasonLabel: 'لا يوجد محتوى للأجبية' };
  }
  const content = electronContent();
  const units = content?.getAgpeya ? await content.getAgpeya(hour.id) : await webGetAgpeya(hour.id);
  return buildPresentation(units, dayKey, `الأجبية — ${hour.label}`, hour.label);
}

/** رفع بخور عشية أو باكر: الخدمة المطابقة لطقس اليوم أو خدمة مختارة صراحةً. */
export async function loadIncensePresentation(
  kind: 'vespers' | 'matins',
  context: ServiceDayContext,
  dateISO: string,
  serviceId?: string,
): Promise<PresentationData> {
  const index = await loadIncenseIndex();
  const all = index?.services ?? [];
  const picked = serviceId ? all.find(service => service.id === serviceId) : undefined;
  const resolution = picked
    ? { entry: picked, exact: true, note: '' }
    : serviceConfigService.incense(index, kind, context);

  const entry = resolution.entry;
  const kindLabel = kind === 'vespers' ? 'رفع بخور عشية' : 'رفع بخور باكر';
  const dayKey = `incense-${entry?.id ?? kind}`;
  if (!entry) {
    return { ...EMPTY_DATA, dayKey, copticDate: kindLabel, seasonLabel: 'لا يوجد محتوى لهذه الخدمة' };
  }

  const content = electronContent();
  const units = content?.getIncense ? await content.getIncense(entry.id, dateISO) : await webGetIncense(entry.id, dateISO);

  const label = entry.label || kindLabel;
  const seasonLabel = resolution.note || (resolution.exact ? 'الطقس المطابق لتاريخ اليوم' : '');
  return buildPresentation(units, dayKey, label, seasonLabel);
}
