export interface ReadingLine {
  id: number;
  /** Index in the original parallel arrays, scoped to a reading part. */
  rowId?: string;
  lang_type: 'arabic' | 'coptic_arabized' | 'coptic';
  text: string;
  speaker?: string | null;
}

export interface ReadingItem {
  speaker?: string | null;
  text_ar?: unknown[];
  text_co?: unknown[];
  text_ar_co?: unknown[];
  [key: string]: unknown;
}

// PHP empty() treats false, 0, "0", null, and empty arrays as empty, but
// preserves whitespace-only strings. JSON text can contain numeric values too.
function isPhpEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === 0 || value === 0n || value === '' || value === '0') {
    return true;
  }
  if (Array.isArray(value)) return value.length === 0;
  return typeof value === 'object' && value !== null && Object.keys(value).length === 0;
}

function toPhpString(value: unknown): string {
  if (value === true) return '1';
  if (value === false || value === null || value === undefined) return '';
  if (Array.isArray(value) || (typeof value === 'object' && value !== null)) return 'Array';
  return String(value);
}

/**
 * Builds normalized line arrays for presentation from lectionary / liturgy reading payloads.
 */
export class ReadingLineAssembler {
  public static buildLines(reading: ReadingItem, partId = '0'): ReadingLine[] {
    const lines: ReadingLine[] = [];
    let lineOrder = 0;
    const speaker = reading.speaker ?? null;

    const textAr = reading.text_ar ?? [];
    const textCo = reading.text_co ?? [];
    const textArCo = reading.text_ar_co ?? [];

    const maxLines = Math.max(textAr.length, textCo.length, textArCo.length);

    for (let i = 0; i < maxLines; i++) {
      const arText = textAr[i] ?? '';
      const coText = textCo[i] ?? '';
      const arCoText = textArCo[i] ?? '';

      if (!isPhpEmpty(arText)) {
        lines.push({
          id: lineOrder++,
          rowId: `${partId}:${i}`,
          lang_type: 'arabic',
          text: toPhpString(arText),
          speaker,
        });
      }

      if (!isPhpEmpty(arCoText)) {
        lines.push({
          id: lineOrder++,
          rowId: `${partId}:${i}`,
          lang_type: 'coptic_arabized',
          text: toPhpString(arCoText),
          speaker,
        });
      }

      if (!isPhpEmpty(coText)) {
        lines.push({
          id: lineOrder++,
          rowId: `${partId}:${i}`,
          lang_type: 'coptic',
          text: toPhpString(coText),
          speaker,
        });
      }
    }

    return lines;
  }

  public static readingHasCoptic(lines: ReadingLine[]): boolean {
    return lines.some((line) => line.lang_type === 'coptic_arabized');
  }
}
