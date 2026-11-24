/**
 * Normalizes Arabic text for precise and flexible searching.
 * Handles:
 * - Removal of Tashkeel (diacritics) and Tatweel
 * - Normalization of Hamza forms to plain Alif
 * - Normalization of Ya / Alif Maqsura
 * - Normalization of Ta Marbuta to Ha
 * - Removal of Tatweel
 * - Normalization of spaces
 */
export class ArabicNormalizer {
  public static normalize(text: string): string {
    // PHP empty('0') is true, so the legacy normalizer also returns '' for "0".
    if (!text || text === '0') {
      return '';
    }

    // 1. Remove Tashkeel (Arabic Diacritics) and Tatweel
    // Matches the exact PHP character class: [ًٌٍَُِّْـ]
    let normalized = text.replace(/[ًٌٍَُِّْـ]/gu, '');

    // 2. Normalize Hamzas to plain Alif
    normalized = normalized.replace(/[إأٱآا]/g, 'ا');
    normalized = normalized.replace(/ؤ/g, 'و');
    normalized = normalized.replace(/ئ/g, 'ي');

    // 3. Normalize Ya / Alif Maqsura
    normalized = normalized.replace(/[ىي]/g, 'ي');

    // 4. Normalize Ta Marbuta to Ha
    normalized = normalized.replace(/ة/g, 'ه');

    // 5. Trim and normalize whitespace
    normalized = normalized.replace(/\s+/g, ' ').trim();

    return normalized;
  }
}
