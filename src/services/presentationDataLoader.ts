import { ReadingLineAssembler, ReadingItem } from '@/core/presentation/ReadingLineAssembler';
import { settingsManager } from '@/services/settingsService';
import { LiturgySection } from '@/types';
import { getLectionary as webGetLectionary, getLiturgy as webGetLiturgy } from '@/services/webContentSource';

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
  } else {
    // Browser: the same JSON files, served as static assets.
    dayData = await webGetLectionary(dayKey, season);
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
  } else {
    liturgyData = await webGetLiturgy(reqData as unknown as Record<string, unknown>);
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
        for (const [partIndex, readingPart] of (alt.content ?? []).entries()) {
          const partLines = ReadingLineAssembler.buildLines(readingPart, String(partIndex));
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

    for (const [partIndex, readingPart] of items.entries()) {
      const partLines = ReadingLineAssembler.buildLines(readingPart, String(partIndex));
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
