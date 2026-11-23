import type { AnyLiturgicalContentBlock, LiturgicalContentBlock, LiturgicalRow } from '../../types/liturgy';

export interface LegacyLanguageArrays {
  speaker?: string | null;
  text_ar: string[];
  text_co: string[];
  text_ar_co: string[];
}

export function isRowContentBlock(block: AnyLiturgicalContentBlock): block is LiturgicalContentBlock {
  return Array.isArray((block as LiturgicalContentBlock).rows);
}

/**
 * Converts row data into the legacy renderer shape without dropping language
 * ownership. Empty values are omitted from the legacy arrays as before.
 */
export function rowsToLegacyArrays(block: LiturgicalContentBlock): LegacyLanguageArrays {
  return {
    speaker: block.speaker,
    text_ar: block.rows.map((row) => row.ar ?? ''),
    text_co: block.rows.map((row) => row.co ?? ''),
    text_ar_co: block.rows.map((row) => row.arCo ?? ''),
  };
}

/**
 * The legacy schema discarded alignment provenance. Preserve every string as
 * a single-language row; never zip parallel arrays based on their index.
 */
export function legacyArraysToRows(block: LegacyLanguageArrays, prefix: string): LiturgicalContentBlock {
  const rows: LiturgicalRow[] = [];
  const append = (language: 'ar' | 'arCo' | 'co', values: string[]) => {
    values.forEach((text, index) => {
      rows.push({
        id: `${prefix}-${language}-${index + 1}`,
        [language]: text,
        flags: ['legacy-alignment-unresolved'],
      });
    });
  };
  append('co', block.text_co ?? []);
  append('arCo', block.text_ar_co ?? []);
  append('ar', block.text_ar ?? []);
  return { speaker: block.speaker, rows };
}
