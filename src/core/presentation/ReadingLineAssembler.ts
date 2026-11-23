export interface ReadingLine {
  id: number;
  lang_type: 'arabic' | 'coptic_arabized' | 'coptic';
  text: string;
  speaker?: string | null;
}

export interface ReadingItem {
  speaker?: string | null;
  text_ar?: (string | null)[];
  text_co?: (string | null)[];
  text_ar_co?: (string | null)[];
  rows?: Array<{ id: string; ar?: string; arCo?: string; co?: string; role?: string }>;
  [key: string]: unknown;
}

/**
 * Builds normalized line arrays for presentation from lectionary / liturgy reading payloads.
 */
export class ReadingLineAssembler {
  public static buildLines(reading: ReadingItem): ReadingLine[] {
    const lines: ReadingLine[] = [];
    let lineOrder = 0;
    const speaker = reading.speaker ?? null;

    if (Array.isArray(reading.rows)) {
      for (const row of reading.rows) {
        if (row.ar?.trim()) lines.push({ id: lineOrder++, lang_type: 'arabic', text: row.ar, speaker: row.role ?? speaker });
        if (row.arCo?.trim()) lines.push({ id: lineOrder++, lang_type: 'coptic_arabized', text: row.arCo, speaker: row.role ?? speaker });
        if (row.co?.trim()) lines.push({ id: lineOrder++, lang_type: 'coptic', text: row.co, speaker: row.role ?? speaker });
      }
      return lines;
    }

    const textAr = reading.text_ar ?? [];
    const textCo = reading.text_co ?? [];
    const textArCo = reading.text_ar_co ?? [];

    const maxLines = Math.max(textAr.length, textCo.length, textArCo.length);

    for (let i = 0; i < maxLines; i++) {
      const arText = textAr[i] ?? '';
      const coText = textCo[i] ?? '';
      const arCoText = textArCo[i] ?? '';

      if (arText && typeof arText === 'string' && arText.trim() !== '') {
        lines.push({
          id: lineOrder++,
          lang_type: 'arabic',
          text: arText,
          speaker,
        });
      }

      if (arCoText && typeof arCoText === 'string' && arCoText.trim() !== '') {
        lines.push({
          id: lineOrder++,
          lang_type: 'coptic_arabized',
          text: arCoText,
          speaker,
        });
      }

      if (coText && typeof coText === 'string' && coText.trim() !== '') {
        lines.push({
          id: lineOrder++,
          lang_type: 'coptic',
          text: coText,
          speaker,
        });
      }
    }

    return lines;
  }

  public static readingHasCoptic(lines: ReadingLine[]): boolean {
    return lines.some((line) => line.lang_type === 'coptic_arabized' || line.lang_type === 'coptic');
  }
}
