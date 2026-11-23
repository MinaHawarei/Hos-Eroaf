import { ReadingLineAssembler, ReadingItem } from '@/core/presentation/ReadingLineAssembler';
import { settingsManager } from '@/services/settingsService';
import { LiturgySection, LiturgicalUnitJSON } from '@/types';

export interface PresentationData {
  dayKey: string;
  copticDate: string;
  seasonLabel: string;
  sections: LiturgySection[];
  slides: any[];
  defaultBaseFontSize: number;
}

export async function loadLectionaryPresentation(
  dayKey: string,
  season?: string
): Promise<PresentationData> {
  let dayData: any = null;

  if (typeof window !== 'undefined' && window.electronAPI?.content?.getLectionary) {
    dayData = await window.electronAPI.content.getLectionary(dayKey, season);
  }

  if (!dayData) {
    return {
      dayKey,
      copticDate: '',
      seasonLabel: '',
      sections: [],
      slides: [],
      defaultBaseFontSize: 28,
    };
  }

  const sectionsRaw = { ...dayData };
  const copticDate = sectionsRaw.Day || '';
  delete sectionsRaw.Day;
  delete sectionsRaw.style;

  const sections: LiturgySection[] = [];
  const slides: any[] = [];

  for (const [key, items] of Object.entries(sectionsRaw)) {
    if (!Array.isArray(items) || items.length === 0) continue;

    const readings = items.map((reading: any, index: number) => {
      const lines = ReadingLineAssembler.buildLines(reading as ReadingItem);
      const hasCoptic = ReadingLineAssembler.readingHasCoptic(lines);
      const sectionName = reading.title_ar || key;

      return {
        id: index + 1,
        title_ar: sectionName,
        intonation: reading.intonation ?? null,
        conclusion: reading.conclusion ?? null,
        has_coptic: hasCoptic,
        lines,
        style: 1,
      };
    }).filter((r) => r.lines.length > 0);

    if (readings.length === 0) continue;

    const sectionName = readings[0].title_ar || key;

    sections.push({
      id: key,
      code: key,
      name_ar: sectionName,
      readings,
    } as LiturgySection);

    for (const reading of readings) {
      slides.push({
        id: `slide-${key}-${reading.id}`,
        day_key: dayKey,
        section_code: key,
        section_name: sectionName,
        title: reading.title_ar,
        intonation: reading.intonation,
        conclusion: reading.conclusion,
        lines: reading.lines,
        has_coptic: reading.has_coptic,
      });
    }
  }

  return {
    dayKey,
    copticDate,
    seasonLabel: dayData.seasonLabel || '',
    sections,
    slides,
    defaultBaseFontSize: 28,
  };
}

export async function loadLiturgyPresentation(
  season = 'annual',
  dayKey: string | number = 0,
  dayName = ''
): Promise<PresentationData> {
  const churchSettings = settingsManager.getChurchSettings();
  const popename = churchSettings.popename || 'تواضروس الثاني';
  const patron = churchSettings.patron || 'العذراء مريم';
  const diocesan_bishop = churchSettings.diocesan_bishop;
  const visiting_bishops = churchSettings.visiting_bishops || [];

  const reqData = {
    dayKey,
    dayName,
    season,
    popename,
    patron,
    diocesan_bishop,
    visiting_bishops,
    bishoprole: diocesan_bishop?.role || 'أسقف',
    bishopCoRole: diocesan_bishop?.coRole || 'أبيسكوبوس',
    DefNoun: diocesan_bishop?.DefNoun || 'ان',
    bishopname: diocesan_bishop?.name || '',
  };

  let liturgyData: any = null;
  if (typeof window !== 'undefined' && window.electronAPI?.content?.getLiturgy) {
    liturgyData = await window.electronAPI.content.getLiturgy(reqData);
  }

  if (!liturgyData) {
    return loadLectionaryPresentation(String(dayKey), season);
  }

  const sections: LiturgySection[] = [];
  const slides: any[] = [];

  for (const [key, sectionData] of Object.entries(liturgyData as Record<string, any>)) {
    if (sectionData.has_alternatives === true) {
      const alternatives = (sectionData.alternatives || []).map((alt: any) => {
        let allLines: any[] = [];
        for (const readingPart of alt.content || []) {
          const partLines = ReadingLineAssembler.buildLines(readingPart);
          allLines = allLines.concat(partLines);
        }
        return {
          label: alt.label,
          title: alt.title,
          style: alt.style,
          has_coptic: ReadingLineAssembler.readingHasCoptic(allLines),
          lines: allLines,
        };
      });

      const section: LiturgySection = {
        id: key,
        code: key,
        name_ar: sectionData.title,
        has_alternatives: true,
        active_index: 0,
        alternatives,
      };
      sections.push(section);

      if (alternatives[0]?.lines?.length > 0) {
        slides.push({
          id: `slide-${key}`,
          day_key: String(dayKey),
          section_code: key,
          section_name: sectionData.title,
          has_alternatives: true,
          active_index: 0,
          alternatives: alternatives.map((alt: any) => ({
            label: alt.label,
            title: alt.title,
            lines: alt.lines,
            has_coptic: alt.has_coptic,
          })),
        });
      }
      continue;
    }

    const items = sectionData.content || [];
    const sectionTitle = sectionData.title;
    let allLinesInOneReading: any[] = [];

    for (const readingPart of items) {
      const partLines = ReadingLineAssembler.buildLines(readingPart);
      allLinesInOneReading = allLinesInOneReading.concat(partLines);
    }

    const hasCoptic = ReadingLineAssembler.readingHasCoptic(allLinesInOneReading);

    sections.push({
      id: key,
      code: key,
      name_ar: sectionTitle,
      has_alternatives: false,
      readings: [
        {
          id: 1,
          title_ar: sectionTitle,
          intonation: sectionData.intonation ?? null,
          conclusion: sectionData.conclusion ?? null,
          has_coptic: hasCoptic,
          lines: allLinesInOneReading,
          style: 1,
        },
      ],
    } as LiturgySection);

    if (allLinesInOneReading.length > 0) {
      slides.push({
        id: `slide-${key}`,
        day_key: String(dayKey),
        section_code: key,
        section_name: sectionTitle,
        title: sectionTitle,
        intonation: sectionData.intonation ?? null,
        conclusion: sectionData.conclusion ?? null,
        lines: allLinesInOneReading,
        has_coptic: hasCoptic,
      });
    }
  }

  return {
    dayKey: String(dayKey),
    copticDate: '',
    seasonLabel: '',
    sections,
    slides,
    defaultBaseFontSize: 28,
  };
}

export function loadPresentationFromUnit(
  unit: LiturgicalUnitJSON,
  dayKey = ''
): PresentationData {
  const title = unit.titles?.ar || unit.id;
  const lines = unit.lines && unit.lines.length > 0
    ? unit.lines
    : (unit.content || []).flatMap((c) => ReadingLineAssembler.buildLines(c as ReadingItem));
  const hasCoptic = unit.has_coptic ?? (unit.lines
    ? unit.lines.some((l) => l.lang_type === 'coptic' || l.lang_type === 'arabic_coptic' || l.lang_type === 'coptic_arabized')
    : ReadingLineAssembler.readingHasCoptic(lines as any));

  const reading = {
    id: 1,
    title_ar: title,
    intonation: unit.intonation ?? null,
    conclusion: unit.conclusion ?? null,
    has_coptic: hasCoptic,
    lines,
    style: unit.style ?? 1,
  };

  const section: LiturgySection = {
    id: unit.id,
    code: unit.id,
    name_ar: title,
    has_alternatives: false,
    readings: [reading],
  } as LiturgySection;

  const slides = [
    {
      id: `slide-${unit.id}`,
      day_key: dayKey,
      section_code: unit.id,
      section_name: title,
      title,
      intonation: unit.intonation ?? null,
      conclusion: unit.conclusion ?? null,
      lines,
      has_coptic: hasCoptic,
    },
  ];

  return {
    dayKey,
    copticDate: '',
    seasonLabel: unit.family || '',
    sections: [section],
    slides,
    defaultBaseFontSize: 28,
  };
}

export async function loadUnitPresentation(
  unitId: string,
  dayKey = ''
): Promise<PresentationData | null> {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.content?.getUnitById) {
    const unit = await (window as any).electronAPI.content.getUnitById(unitId);
    if (unit) {
      return loadPresentationFromUnit(unit as LiturgicalUnitJSON, dayKey);
    }
  }
  return null;
}

export async function loadSequencePresentation(
  sequenceId: string
): Promise<PresentationData | null> {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.content?.getSequence) {
    const seq: any = await (window as any).electronAPI.content.getSequence(sequenceId);
    if (!seq) return null;

    const sections: LiturgySection[] = [];
    const slides: any[] = [];

    for (const entry of seq.entries || []) {
      if (entry.status === 'missing' || !entry.unit_id) {
        // Skip missing slots gracefully: placeholders NEVER reach the UI as blank slides
        continue;
      }
      const unit = await (window as any).electronAPI.content.getUnitById(entry.unit_id);
      if (unit) {
        const pres = loadPresentationFromUnit(unit as LiturgicalUnitJSON);
        sections.push(...pres.sections);
        slides.push(...pres.slides);
      }
    }

    return {
      dayKey: sequenceId,
      copticDate: '',
      seasonLabel: seq.title_ar || sequenceId,
      sections,
      slides,
      defaultBaseFontSize: 28,
    };
  }
  return null;
}
